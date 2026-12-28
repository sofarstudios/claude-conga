import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'
import { config } from '../config'
import { BANDS, clubButton, clubField, clubLayout, clubWords } from './club'
import { handNote, tileBox, tilesToLoad, type Cell, type Tile } from './layout'
import { pencil, readSketch, type Item } from './sketch'
import { draw, type Attached } from './draw'
import { clear, dataDir, isWorkingCopy, lineDir } from './files'
import { inkLive, join, start, startFrom, type Made } from './picture'
import { adminFile, call, enter, EVERYONE, keepName, playerName, readName, room, roomFrom, server, share, showLive, sync, takeDown, tidyName, type Live } from './server'
import { check } from './check'
import { checkComputer, checkVersion, missing, outdated, updateGame } from './version'

const PANE = 'conga'
/** Most sessions are for work, so the game keeps out of one until /conga is typed there. Kept with the conversation. */
const isPlaying = atom({ plugin: 'conga', key: 'isPlaying' } as const, false)
// The rulers: a blank of known pixels in a known count of cells, the rest measured.
const RULER = { columns: 250, widthPx: 1200, rows: 200, heightPx: 2400 }
const blank = (w: number, h: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"></svg>`

const log: Record<string, unknown> = {}
let written = ''

// For Claude to read back: what the real pane reported.
async function note($: EngineInterface, facts: Record<string, unknown>) {
  Object.assign(log, facts)
  const text = JSON.stringify(log, null, 1)
  if (text === written) return
  written = text
  await $.fs.write(`${await dataDir($)}/debug.json`, text).catch(() => {})
}

/** Changes with every load. The app keeps the rulers across a reload, and they answer again only when this changes. */
let loadedAt = 0

/** Two invisible rulers behind the first tile, taking no room. */
function measure($: EngineInterface, e: any) {
  const { Box, Svg, Client } = $.ui.resolve(e)
  return (
    <Box position="absolute" top={0} left={0} width="100%" height={1} overflow="hidden">
      <Box position="absolute" top={0} left={0} width={RULER.columns} height={1} flexDirection="row">
        <Svg source={blank(RULER.widthPx, 1)} alt=" " width={RULER.widthPx} height={1} />
        <Client key="ruler-x" module="./ruler.tsx" flexGrow={1} height={1} props={{ loadedAt }} />
      </Box>
      <Box position="absolute" top={0} left={0} width={10} height={RULER.rows} flexDirection="column">
        <Svg source={blank(1, RULER.heightPx)} alt=" " width={1} height={RULER.heightPx} />
        <Client key="ruler-y" module="./ruler.tsx" flexGrow={1} width={2} props={{ loadedAt }} />
      </Box>
      <Box position="absolute" top={0} left={0} width={1} height={1}>
        <Client key="pulse" module="./pulse.tsx" width={1} height={1} props={null} />
      </Box>
    </Box>
  )
}

/** Someone else's drawing, in pencil and then in ink, `top` rows down the pane. */
function pencilled($: EngineInterface, e: any, { items, ink, strip, top }: { items: Item[]; ink?: string; strip: number; top: number }, frame: { rows: number; columns: number; left: number }, cell: Cell) {
  const { Box, Image, Svg } = $.ui.resolve(e)
  if (ink) return (
    <Box key="sketch" position="absolute" top={top} left={frame.left} width={frame.columns} height={frame.rows}>
      <Image source={{ png: ink }} columns={frame.columns} rows={frame.rows} alt="The drawing so far, in ink" />
    </Box>
  )
  const height = Math.round(frame.rows * cell.height), width = Math.round((height * 16) / 9)
  return (
    <Box key="sketch" position="absolute" top={top} left={frame.left} width={frame.columns} height={frame.rows} justifyContent="center">
      <Svg source={pencil(items, { width, height, strip, paper: config.blank })} alt="The drawing so far" width={width} height={height} />
    </Box>
  )
}

type Turn = {
  dir: string
  stripHeight: number
  endsAt: number
  /** The version on show: 0 is the blank canvas. */
  shown: number
  /** Counts every attempt, failed ones too. */
  tries: number
  /** The shorthand of the version on show, for Claude to change. */
  drawn?: string
  isDrawing?: boolean
  /** What Claude has sketched so far, while it draws; `lines` is how many could be read. */
  sketch?: { text: string; lines: number }
  isInking?: boolean
  isAskingToCancel?: boolean
  /** Dev mode: the clock waits and typing goes to Claude. */
  isDev?: boolean
  /** Time ran out while Claude was drawing: what it is drawing is shared when it is done. */
  isTimeUp?: boolean
  /** The time left while the clock waits, in dev mode only. */
  pausedMs?: number
  /** Counts the alarms set, so only the latest one ends the turn. */
  alarm: number
  waiting: { prompt: string; images: Attached[] }[]
  /** Held on the server, when playing with other people. */
  ticket?: string
  room?: string
  /** For those looking on: the newest sketch not sent yet, and whether one is on its way or the server cannot take any. */
  toShow?: { sketch: string; isDone: boolean }
  isShowing?: boolean
  sending?: Promise<boolean>
  cannotShow?: boolean
  /** Stops the drawing under way. */
  stop?: AbortController
}
let turn: Turn | undefined
/** In line on the server. With an offer it is this player's turn, once they press Start. */
type Offer = { ticket: string; stripHeight: number; dir: string; startBy: number; ready: Promise<Made> }
let waiting: { ahead?: number; stripHeight: number; offer?: Offer } | undefined
/** What is kept of a turn on the server, so that it can be picked up again after the app was closed. */
type Held = { ticket: string; room: string; at: string; dir?: string; stripHeight?: number; endsAt?: number; shown?: number; tries?: number; drawn?: string }
/** The piece just submitted, on show until the next turn. */
let finished: { dir: string; shown: number; isJoining: boolean; error?: string } | undefined
/** Set when a piece was just shared: the view starts at the newest piece. */
let landing = false
let isLanding = false
/** What the panel drew last was the whole line, and whether its end was in view. */
let isLineShown = false
let isAtEnd = false
let isWatching = false
/** Someone else's drawing under way, shown in pencil at the end of the line. */
let live: Live | undefined
/** That drawing in ink, once Claude has stopped drawing, and for how many looks the sketch has stayed as it is. */
let inked: { sketch: string; small?: string; full?: string } | undefined
let sameFor = 0

/** Looks for new pieces while the line is on screen, and stops by itself when it is not. */
async function watch($: EngineInterface, surface: string) {
  if (isWatching) return
  isWatching = true
  if (!(await server($))) return // played alone, nobody else adds to it: never asked again
  const isOn = () => isLineShown && !turn && !waiting && !isStarting && (surface !== 'desktop' || isUp)
  let quiet = 0
  const look = async () => {
    if (!isOn()) return void (isWatching = false, live = undefined) // the next time the line is drawn, this starts again
    quiet++
    let isTold = false
    await sync($, isOn, () => {
      quiet = 0
      live = undefined // it is this piece now
      if (!isOn()) return
      // Someone at the end is taken to the new piece; someone looking further up is left where they are.
      if (isAtEnd) landing = true
      else if (!isTold) $.ui.toast('Claude Conga: a new piece was added. Scroll down to see it.')
      isTold = true
      $.ui.invalidate('ui.render')
    }, now => {
      if (now.isTaken) quiet = 0
      sameFor = now.sketch === live?.sketch ? sameFor + 1 : 0
      if (!sameFor && !live?.sketch && isAtEnd) landing = true // it takes up room below the last piece
      live = now
      if (!sameFor) $.ui.invalidate('ui.render')
      // Claude has stopped, so it is inked, as it is for the person drawing. An older game never says so: then it is when nothing has changed for a while.
      const { sketch, stripHeight, isDone } = now
      if (!(isDone || sameFor >= 5) || !sketch || !stripHeight || inked?.sketch === sketch) return
      const mine = inked = { sketch } as NonNullable<typeof inked>
      void lineDir($).then(dir => inkLive($, dir, sketch, stripHeight)).then(made => {
        Object.assign(mine, made)
        if (live?.sketch === sketch) $.ui.invalidate('ui.render')
      }).catch(() => {}) // the pencil stays
    })
    $.clock.after(live?.sketch && !live.isDone ? config.drawingMs : live?.isTaken ? config.liveMs : quiet > 60 ? config.watchMs * 6 : config.watchMs, look)
  }
  await look()
}
/** Prompts let into the chat for the game, until the chat turn that carries them starts. */
const sent: string[] = []
/** The chat turns the game answers, so that no model is asked. */
const gameTurns = new Set<string>()
/** "Claude, ..." during a turn is for the chat, not the drawing. */
const isForClaude = (text: string) => /^\s*(hey\s+)?@?claude\b/i.test(text)

async function readImages($: EngineInterface, attachments: readonly { type: string; id?: string }[]): Promise<Attached[]> {
  const images: Attached[] = []
  for (const { type, id } of attachments) {
    if (type !== 'image' || !id) continue
    let base64 = '', offset: number | undefined = 0, mediaType = 'image/png'
    while (offset !== undefined) {
      const part = await $.prompt.media({ id, offset }) as any
      if (part.base64 === undefined) throw new Error('that image could not be read')
      base64 += part.base64
      mediaType = part.mediaType
      offset = part.next
    }
    images.push({ mediaType, base64 })
  }
  return images
}

/** Lets those looking on see the drawing appear: the newest sketch, one at a time and not too often. */
async function showOthers($: EngineInterface, mine: Turn, sketch: string, isDone = false) {
  if (!mine.ticket || mine.cannotShow) return
  mine.toShow = { sketch, isDone }
  if (mine.isShowing && !isDone) return
  mine.isShowing = true
  await mine.sending // a finished drawing waits for nothing else, but must not be overtaken by a part of it
  const next = mine.toShow
  if (!next) return
  mine.toShow = undefined
  mine.sending = showLive($, mine.ticket, next.sketch, mine.room!, next.isDone)
  if (!(await mine.sending)) return void (mine.cannotShow = true)
  $.clock.after(config.liveMs, () => {
    mine.isShowing = false
    if (turn === mine && mine.toShow) void showOthers($, mine, mine.toShow.sketch, mine.toShow.isDone)
  })
}

/** Draws every prompt that is waiting, together, and says in a line how it went. */
async function drawWaiting($: EngineInterface, stopped: AbortSignal | undefined): Promise<string> {
  const mine = turn
  if (!mine) return 'That turn is over, so this was not drawn.'
  const batch = mine.waiting.splice(0)
  if (!batch.length) return mine.shown ? 'Already in your drawing.' : 'Nothing to draw.'
  const version = ++mine.tries
  const images = batch.flatMap(b => b.images)
  const stop = mine.stop = new AbortController()
  if (stopped?.aborted) stop.abort()
  stopped?.addEventListener('abort', () => stop.abort())
  mine.isDrawing = true
  if (mine.ticket) void call($, 'POST', `/turns/${mine.ticket}/keep`, undefined, mine.room) // it may end a little late
  void $.store.set('hasDrawn', true).catch(() => {}) // the first-time note has done its job
  mine.isInking = false
  mine.sketch = undefined
  const sketchTimes: number[] = []
  $.ui.invalidate('ui.render')
  const drawn = await draw($, {
    dir: mine.dir, version, stripHeight: mine.stripHeight, sketch: mine.drawn,
    prompt: batch.map(b => b.prompt).join('\nThen: '), images, signal: stop.signal,
    onText: text => {
      if (turn !== mine) return
      const lines = readSketch(text, false).length
      if (lines === (mine.sketch?.lines ?? 0)) return
      mine.sketch = { text, lines }
      sketchTimes.push(lines)
      void showOthers($, mine, text.slice(0, text.lastIndexOf('\n')))
      $.ui.invalidate('ui.render')
    },
    onInk: sketch => {
      if (turn !== mine) return
      mine.isInking = true
      void showOthers($, mine, sketch, true)
      $.ui.invalidate('ui.render')
    },
  }).catch((error: unknown) => ({ ok: false as const, error: String((error as Error)?.message ?? error) }))
  mine.isDrawing = false
  mine.isInking = false
  if (turn !== mine) return 'The turn ended before this was drawn.'
  if (!drawn.ok && mine.drawn) void showOthers($, mine, mine.drawn, true) // back to the last good one
  if (drawn.ok) {
    mine.drawn = drawn.sketch
    mine.shown = version
    void keepHeld($, mine)
    timings.push({ version, model: config.model, effort: config.effort, modelMs: drawn.modelMs, inkMs: drawn.inkMs, tokens: drawn.tokens, images: images.length, isCut: drawn.isCut, characters: drawn.sketch.length, sketchSteps: sketchTimes })
  }
  $.ui.invalidate('ui.render')
  await note($, { timings, lastError: drawn.ok ? null : drawn.error })
  const said = drawn.ok
    ? 'Your drawing is ready.'
    : `${drawn.error}${mine.shown ? ' Your last drawing is still there.' : ''}`
  if (mine.isTimeUp) $.clock.after(0, () => timeUp($, mine))
  return said
}
const aheadWords = (ahead = 0) => (!ahead ? 'You are next in line.' : ahead === 1 ? '1 person is ahead of you.' : `${ahead} people are ahead of you.`)
/** Uses the name they gave; without one, as after an update mid-turn, it just says so. */
const yourTurn = () => (playerName ? config.gameBar.yours.replace('{name}', playerName) : config.gameBar.yours.replace(', {name}', ''))
const timings: Record<string, unknown>[] = []

/** Draws the set in config.ts at once, for Claude to look at and time. */
async function bench($: EngineInterface) {
  const root = `${await dataDir($)}/bench/${await $.clock.now()}`
  const results = await Promise.all(config.bench.map(async (one: any) => {
    const dir = `${root}/${one.name}`, stripHeight = 103
    await $.fs.write(`${dir}/turn.json`, JSON.stringify({ ...one, stripHeight }))
    const ready = await start($, undefined, stripHeight, dir)
    if (!ready.ok) return { ...one, ...ready }
    const drawn = await draw($, { dir, version: 1, stripHeight, prompt: one.prompt, images: [], model: one.model, measure: one.measure })
      .catch((error: unknown) => ({ ok: false as const, error: String(error) }))
    return { ...one, ...drawn, sketch: undefined, characters: drawn.ok ? drawn.sketch.length : 0 }
  }))
  await $.fs.write(`${root}/results.json`, JSON.stringify(results, null, 1))
  $.ui.toast(`Claude Conga: ${results.filter((r: any) => r.ok).length} of ${results.length} timed drawings worked.`)
}

function endTurn($: EngineInterface) {
  turn?.stop?.abort()
  turn = undefined
  $.ui.invalidate('ui.render')
}

/** Ends a turn with nothing to show for it. The next person need not wait for its time to run out. */
function giveUp($: EngineInterface) {
  if (turn?.ticket) letGo($, turn.ticket, turn.room)
  endTurn($)
}

function letGo($: EngineInterface, ticket: string, where = room) {
  void call($, 'DELETE', `/turns/${ticket}`, undefined, where)
  void $.store.delete('held').catch(() => {})
}

async function keepHeld($: EngineInterface, { ticket, room, dir, stripHeight, endsAt, shown, tries, drawn }: Turn) {
  if (ticket) await $.store.set('held', { ticket, room: room!, at: await server($), dir, stripHeight, endsAt, shown, tries, drawn } satisfies Held).catch(() => {})
}

/** A turn left open when the app was closed or the game reloaded: carried on if there is time, and given back if not. */
async function pickUp($: EngineInterface) {
  const held = await $.store.get('held').catch(() => undefined) as Held | undefined
  if (!held || held.at !== await server($)) return false
  const now = await $.clock.now()
  if (held.room !== room || !held.dir || (held.endsAt ?? 0) < now + 5000) return void letGo($, held.ticket, held.room)
  const said = await call($, 'POST', `/turns/${held.ticket}/here`)
  if (said.status === 0) { $.ui.toast('Claude Conga: ' + said.error); return true } // the turn may still be there: nothing is thrown away
  if (said.status !== 200) {
    await $.store.delete('held').catch(() => {})
    $.ui.toast('Claude Conga: your last turn went to the next person, so you are back in line.')
    return false
  }
  const mine: Turn = { ticket: held.ticket, room, dir: held.dir, stripHeight: held.stripHeight!, endsAt: held.endsAt!, shown: held.shown ?? 0, tries: held.tries ?? 0, drawn: held.drawn, waiting: [], alarm: 0 }
  open($, mine, mine.endsAt - now)
  return true
}

/** Asks the server for a turn: it is theirs at once if nobody is drawing, or they wait in line. */
async function getInLine($: EngineInterface, pictureWidthPx: number) {
  if (waiting) return
  if (await pickUp($)) return
  const mine = waiting = { stripHeight: stripFor(pictureWidthPx) } as NonNullable<typeof waiting>
  const trouble = await askTurn($, mine)
  if (trouble) { if (waiting === mine) waiting = undefined; return void $.ui.toast(`Claude Conga: ${trouble}`) }
  // They pressed the button a moment ago, so they are here: no need to press again.
  if (mine.offer) return takeTurn($, mine)
  void sync($, () => waiting === mine && !mine.offer) // so that the line is ready to show after their turn
}

/** One question to the server, and the next one set. Gives back why it cannot go on. */
async function askTurn($: EngineInterface, mine: NonNullable<typeof waiting>): Promise<string | undefined> {
  const said = await call($, 'POST', '/turns', { stripHeight: mine.stripHeight, isHeld: true })
  if (waiting !== mine) { // they left the line meanwhile
    if (said.status === 200) letGo($, said.ticket)
    return
  }
  if (said.status === 409) return 'you already have a turn in this line, perhaps in another window. It frees up within a few minutes.'
  if (said.status !== 200 && said.status !== 202) return said.error ?? 'the conga line did not answer.'
  if (said.status === 200) {
    const now = await $.clock.now(), dir = `${await dataDir($)}/turns/${now}`
    mine.offer = { ticket: said.ticket, stripHeight: said.stripHeight, dir, startBy: now + said.msLeft, ready: startFrom($, said.from, said.stripHeight, dir) }
    await $.store.set('held', { ticket: said.ticket, room, at: await server($) } satisfies Held).catch(() => {})
  } else {
    mine.ahead = said.ahead
    $.clock.after(config.askMs, () => void askAgain($, mine))
  }
  $.ui.invalidate('ui.render')
}

/** Tells the server, until the turn is over, that the player is still there. A call that fails is simply made again. */
function checkIn($: EngineInterface, mine: Turn) {
  $.clock.after(config.hereMs, async () => {
    if (turn !== mine) return
    const said = await call($, 'POST', `/turns/${mine.ticket}/here`, undefined, mine.room)
    if (turn !== mine) return
    // Near the end the turn may be over there and not here: then sharing settles it.
    if (said.status === 410 && !mine.isTimeUp && (await $.clock.now()) < mine.endsAt) {
      void $.store.delete('held').catch(() => {})
      endTurn($)
      return void $.ui.toast('Claude Conga: we lost touch with you for a while, so the next person has your place. Get in line again any time.')
    }
    checkIn($, mine)
  })
}

async function askAgain($: EngineInterface, mine: NonNullable<typeof waiting>) {
  if (waiting !== mine) return
  const trouble = await askTurn($, mine)
  if (waiting !== mine) return
  // A missed answer or two keeps the place; the server lets go of it after 30 seconds.
  if (trouble) return void $.clock.after(config.askMs, () => void askAgain($, mine))
  if (!mine.offer) return
  $.ui.toast('Claude Conga: it is your turn. Press Start within a minute.')
  $.clock.after(mine.offer.startBy - (await $.clock.now()), () => {
    if (waiting !== mine) return
    leaveLine($)
    $.ui.toast('Claude Conga: your turn went to the next person in line.')
  })
}

function leaveLine($: EngineInterface) {
  const mine = waiting
  waiting = undefined
  if (mine?.offer) letGo($, mine.offer.ticket)
  else if (mine) void call($, 'DELETE', '/turns')
  $.ui.invalidate('ui.render')
}

/** The clock starts here, once the strip is ready to look at. */
async function takeTurn($: EngineInterface, mine: NonNullable<typeof waiting>) {
  const { ticket, dir, stripHeight, ready } = mine.offer!, made = await ready
  if (waiting !== mine) return
  const said = made.ok ? await call($, 'POST', `/turns/${ticket}/start`) : { status: 0, error: made.error }
  if (waiting !== mine) return
  if (said.status !== 200) { leaveLine($); return void $.ui.toast('Claude Conga could not start a turn: ' + said.error) }
  waiting = undefined
  open($, { ticket, room, dir, stripHeight, endsAt: (await $.clock.now()) + said.msLeft, shown: 0, tries: 0, waiting: [], alarm: 0 }, said.msLeft)
  await keepHeld($, turn!)
}

let isStarting = false
/** How the start button looks: pressed for a blink, then loading. */
let startLook: 'rest' | 'pressed' | 'loading' = 'rest'
/** The words on the button that was pressed: they stay until it says Loading. */
let pressedWords: string = config.startButton
let scrollCount = 0
/** A press that is waited for gets a spinner from the app, so Start is not; a second press meanwhile does nothing. */
async function startOnce($: EngineInterface, pictureWidthPx: number) {
  if (isStarting) return
  isStarting = true
  pressedWords = waiting?.offer ? config.startReady : config.startButton
  startLook = 'pressed'
  $.ui.invalidate('ui.render')
  $.clock.after(150, () => {
    if (!isStarting) return
    startLook = 'loading'
    $.ui.invalidate('ui.render')
  })
  await (waiting?.offer ? takeTurn($, waiting) : await server($) ? getInLine($, pictureWidthPx) : startTurn($, pictureWidthPx)).catch((error: unknown) => $.ui.toast('Claude Conga could not start a turn: ' + String(error)))
  isStarting = false
  startLook = 'rest'
  $.ui.invalidate('ui.render')
}

/** Asks after a newer version now and then while the panel is closed, so that the bar can offer it. */
let askedVersionAt = 0
async function askVersion($: EngineInterface) {
  const now = await $.clock.now()
  if (now - askedVersionAt < config.versionMs) return
  askedVersionAt = now
  if (await checkVersion($).catch(() => false)) $.ui.invalidate('ui.render')
}

/** The button's press while a newer version is out. */
async function pressUpdate($: EngineInterface) {
  if (isStarting) return
  isStarting = true
  pressedWords = config.startUpdate
  startLook = 'loading'
  $.ui.invalidate('ui.render')
  const trouble = await updateGame($).catch((error: unknown) => 'Claude Conga could not update: ' + String(error))
  if (trouble) $.ui.toast(trouble)
  isStarting = false
  startLook = 'rest'
  $.ui.invalidate('ui.render')
}

/** The piece being added, which the next turn waits for. */
let joining: Promise<unknown> = Promise.resolve()

/** Locks the latest version and joins it to the conga line. */
async function submit($: EngineInterface, mine: Turn) {
  if (turn !== mine || !mine.shown) return
  const done = { dir: mine.dir, shown: mine.shown, isJoining: true, error: undefined as string | undefined }
  finished = done
  endTurn($)
  const adding = mine.ticket ? shareOut($, mine) : join($, mine.dir, mine.shown, mine.stripHeight)
  joining = adding
  const added = await adding
  done.isJoining = false
  if (!added.ok) {
    done.error = added.error
    $.ui.toast(mine.ticket ? `Claude Conga: ${added.error}` : 'Claude Conga could not add this piece: ' + added.error)
  }
  if (finished === done) landing = true
  if (added.ok) $.clock.after(0, () => nameSession($))
  await note($, { lastSubmit: added })
  $.ui.invalidate('ui.render')
}

/** Sends the piece, then brings the line up to date with it and everyone else's. */
async function shareOut($: EngineInterface, mine: Turn): Promise<Made> {
  const since = await $.clock.now(), said = await share($, mine.ticket!, mine.drawn ?? '', mine.room!)
  void $.store.delete('held').catch(() => {})
  if (said.status !== 200) return { ok: false, error: said.error ?? 'it was not accepted.' }
  const trouble = await sync($)
  return trouble ? { ok: false, error: 'your piece was shared, but the line could not be shown. ' + trouble } : { ok: true, ms: (await $.clock.now()) - since }
}

/** Opens the pane, bringing the side panel back if the person had closed it. */
async function show($: EngineInterface) {
  // Opening a pane that is already open only renames it, so close it first.
  await $.ui.close({ id: PANE }).catch(() => {})
  return $.ui.open({ id: PANE, title: config.name, backgroundColor: config.background })
}

/** What /conga does, and the game bar's Start: the panel opens on the turn under way, or on the start screen. */
async function openGame($: EngineInterface) {
  finished = undefined
  startWidth = undefined
  if (!turn && !waiting) await Promise.all([checkComputer($), checkVersion($)]).catch(() => {})
  const opened = await show($)
  if (opened.isPlaced) await update($, isPlaying, () => true, { lasts: 'transcript' })
  $.ui.invalidate('ui.render')
  return opened.isPlaced ? undefined : `${config.name} could not open: ${opened.reason}`
}

/** The picture's width on the start screen, while that is what the panel shows. */
let startWidth: number | undefined

/** Whether the desktop app has the panel on screen, by its pulse. */
let isUp = false
let beats = 0
function beat($: EngineInterface) {
  const mine = ++beats
  if (!isUp) $.ui.invalidate('ui.render')
  isUp = true
  $.clock.after(1600, () => {
    if (mine !== beats) return
    isUp = false
    $.ui.invalidate('ui.render')
  })
}
/** What is in the name field, before it is kept. */
let typedName = ''
let pressName: () => unknown = () => {}
/** Whether they have clicked in the field: then its grey words are gone for good. */
let isTyping = false
const isName = (text: string) => (tidyName(text).match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= config.nameLeast
function typeName($: EngineInterface, text: string) {
  if (isTyping && text === typedName) return
  isTyping = true
  typedName = text
  $.ui.invalidate('ui.render')
}

/** Whether the panel is open on the start screen: then the game bar has nothing to say. */
async function isAtStart($: EngineInterface, surface: string) {
  if (turn || finished) return false
  if (surface === 'desktop') return isUp
  return startWidth !== undefined && (await $.ui.panes().catch(() => [])).some(p => p.id === PANE && p.isShown)
}

/** The game bar's Start: it opens the panel on the start screen. */
async function pressStart($: EngineInterface) {
  if (isStarting) return
  const trouble = await openGame($)
  if (trouble) $.ui.toast(trouble)
}

/** The bar's Start, when this player's turn has come. */
function pressTake($: EngineInterface, surface: string) {
  if (surface !== 'desktop') void $.ui.open({ id: PANE, title: config.name, backgroundColor: config.background })
  else if (!isUp) void show($)
  void startOnce($, 0) // the server has already said how high the strip is
}

let isNamed = !config.sessionTitle

/**
 * Names the session once per load, so a name the person picks later is left alone. Only after a piece is shared:
 * the app may ask the person about it, which is no way to meet the game.
 */
async function nameSession($: EngineInterface) {
  if (isNamed) return
  isNamed = true
  // The desktop sidebar keeps its own name, which only the app's tool changes. A terminal has no such tool.
  const inApp: any = await $.tool.call({ tool: 'mcp__ccd_session_mgmt__set_session_title', session_id: 'self', title: config.sessionTitle } as any)
    .catch((error: unknown) => ({ deny: String(error) }))
  const isDone = inApp.deny === undefined && !inApp.isError
  if (!isDone) await $.command.run({ command: 'rename', args: config.sessionTitle }).catch(() => {})
  await note($, { renamed: { isDone, said: JSON.stringify(inApp).slice(0, 400) } })
}

const chatBoxWords = (mine: Turn) => (mine.shown ? config.chatBox.later : config.chatBox.first)

/** The desktop app's placeholder is its own, so the words go in as a suggested prompt. */
async function suggest($: EngineInterface) {
  if (!turn || turn.isDev) return
  const said = await $.prompt.suggest({ text: chatBoxWords(turn) }).catch((error: unknown) => ({ failed: String(error) }))
  await note($, { chatBox: said })
}

async function land($: EngineInterface) {
  isLanding = false
  if (turn) return void (landing = false)
  const moved = await $.ui.scroll({ to: 'end', in: PANE }).catch((error: unknown) => String(error))
  landing = false
  await note($, { landed: { moved } })
  $.ui.invalidate('ui.render')
}

/** Ends the turn when its time is up. */
function setAlarm($: EngineInterface, mine: Turn, ms: number) {
  const alarm = ++mine.alarm
  $.clock.after(ms, () => {
    if (turn !== mine || mine.alarm !== alarm) return
    // Asked for in time, so it counts: the turn ends when Claude has drawn it.
    if (mine.isDrawing) return void (mine.isTimeUp = true)
    return timeUp($, mine)
  })
}

async function timeUp($: EngineInterface, mine: Turn) {
  if (turn !== mine || mine.isDev) return
  if (mine.shown) {
    $.ui.toast('Claude Conga: time is up. Your latest version was shared.')
    return submit($, mine)
  }
  giveUp($)
  $.ui.toast('Claude Conga: time is up with nothing drawn, so this turn is a pass.')
}

async function holdClock($: EngineInterface, mine: Turn) {
  const now = await $.clock.now()
  if (mine.pausedMs !== undefined) return
  mine.pausedMs = Math.max(1000, mine.endsAt - now)
  mine.isTimeUp = false
  mine.alarm++
}

async function runClock($: EngineInterface, mine: Turn) {
  const now = await $.clock.now()
  if (turn !== mine || mine.pausedMs === undefined || mine.isDev) return
  mine.endsAt = now + mine.pausedMs
  setAlarm($, mine, mine.pausedMs)
  mine.pausedMs = undefined
}

async function toggleDev($: EngineInterface, mine: Turn) {
  mine.isDev = !mine.isDev
  if (mine.isDev) {
    mine.stop?.abort() // a drawing under way would hold up the chat
    await holdClock($, mine)
  } else {
    await runClock($, mine)
    $.clock.after(200, () => suggest($))
  }
  $.ui.invalidate('ui.render')
}

/** Clears away what a Chrome left behind when the app was closed in the middle of a picture. */
async function sweep($: EngineInterface) {
  const old = (await $.clock.now()) - 10 * 60_000, dir = `${await dataDir($)}/chrome`
  for (const f of await $.fs.list(dir).catch(() => [])) if (parseInt(f.name) < old) await clear($, `${dir}/${f.name}`)
}

/** The strip is a set height on screen, so its share of the art depends on the pane. */
const stripFor = (pictureWidthPx: number) => Math.max(60, Math.min(240, Math.round((config.stripHeight * config.full.width) / pictureWidthPx)))

/** What the next turn carries on from: the newest piece, or nothing for the starter. */
async function nextUp($: EngineInterface, pictureWidthPx: number) {
  await joining
  const pieces = (await $.fs.list(`${await lineDir($)}/pieces`).catch(() => [])).filter(f => /^\d+\.png$/.test(f.name)).sort((a, b) => (a.name < b.name ? -1 : 1))
  const newest = pieces.at(-1)
  const from = newest && `pieces/${newest.name.replace(/\.png$/, '')}`
  const stripHeight = stripFor(pictureWidthPx)
  const page = await $.fs.stat(`${$.plugin.root}/picture/page.html`).catch(() => undefined)
  return {
    from, stripHeight, key: [from, newest?.mtimeMs, stripHeight, config.inkStyle, page?.mtimeMs].join(' '),
    readyDir: `${await dataDir($)}/ahead/${from?.replace(/\W/g, '-') ?? 'starter'}-${stripHeight}`,
  }
}

/** A turn made ready while the start screen shows, so that the button need not wait for it. */
let ahead: { key: string; done: Promise<Made> } | undefined
let aheadAsks = 0

/** Waits until the start screen has settled: measuring the panel changes the strip's height. */
function askAhead($: EngineInterface, pictureWidthPx: number) {
  const ask = ++aheadAsks
  $.clock.after(500, () => { if (ask === aheadAsks) void prepareAhead($, pictureWidthPx).catch(() => {}) })
}

/** The folder's `ready` file holds the key of what is in it, so a session that was asleep, or another one, can use it too. */
async function isReady($: EngineInterface, dir: string, key: string) {
  return (await $.fs.read(`${dir}/ready`).catch(() => '')) === key
}

async function prepareAhead($: EngineInterface, pictureWidthPx: number) {
  const { from, stripHeight, key, readyDir: dir } = await nextUp($, pictureWidthPx)
  if (turn || finished || isStarting || ahead?.key === key || await isReady($, dir, key)) return
  const mine = ahead = { key, done: (async () => {
    await $.fs.remove(`${dir}/ready`).catch(() => {})
    await $.fs.write(`${dir}/turn.json`, JSON.stringify({ from, stripHeight }))
    const made = await start($, from, stripHeight, dir)
    if (made.ok) await $.fs.write(`${dir}/ready`, key)
    return made
  })().catch(error => ({ ok: false as const, error: String(error) })) }
  if (!(await mine.done).ok && ahead === mine) ahead = undefined
}

/** Moves what was made ready into the turn's own folder; false when there is nothing that fits. */
async function takeAhead($: EngineInterface, key: string, readyDir: string, dir: string) {
  const mine = ahead?.key === key ? ahead : undefined
  ahead = undefined
  await mine?.done
  if (!(await isReady($, readyDir, key))) return false
  try {
    await $.fs.remove(`${readyDir}/ready`) // it is this turn's now, and no other session's
    for (const f of await $.fs.list(readyDir)) await $.fs.rename(`${readyDir}/${f.name}`, `${dir}/${f.name}`)
    void clear($, readyDir)
    return true
  } catch { return false }
}

/** Starts a turn from the newest piece, or from the starter when there is none. */
async function startTurn($: EngineInterface, pictureWidthPx: number) {
  const { from, stripHeight, key, readyDir } = await nextUp($, pictureWidthPx)
  const now = await $.clock.now()
  const dir = `${await dataDir($)}/turns/${now}`
  if (!(await takeAhead($, key, readyDir, dir))) {
    await $.fs.write(`${dir}/turn.json`, JSON.stringify({ from, stripHeight }))
    const ready = await start($, from, stripHeight, dir)
    if (!ready.ok) return void $.ui.toast('Claude Conga could not start a turn: ' + ready.error)
  }
  open($, { dir, stripHeight, endsAt: (await $.clock.now()) + config.turnMs, shown: 0, tries: 0, waiting: [], alarm: 0 }, config.turnMs)
}

/** Puts a turn that is ready in front of the player. */
function open($: EngineInterface, mine: Turn, ms: number) {
  turn?.stop?.abort()
  turn = mine
  finished = undefined
  $.clock.after(100, () => { void $.ui.scroll({ to: 'start', in: PANE }).catch(() => {}) }) // the pane may still be at the conga line's end
  $.clock.after(200, () => suggest($))
  setAlarm($, mine, ms)
  if (mine.ticket) checkIn($, mine)
  $.ui.invalidate('ui.render')
}

export const register: Register = on => {
  let cell: Cell = config.fallbackCell
  const measured: { width?: number; height?: number } = {}
  let scrolls = 0 // moves the person made that the app told us about
  const pixels = new Map<string, string>()
  let isStill = false // the person asks for less motion
  let bands: string[] | undefined // what moves over it
  let scenery: string | undefined // the start screen's picture; empty if it could not be read

  on('session.start', async ($, e, next) => {
    loadedAt = await $.clock.now()
    // The size measured last time is right unless the text size was changed since, and then the rulers put it right.
    const kept = await $.store.get('cell').catch(() => undefined) as Cell | undefined
    if (kept?.width && kept?.height && !measured.width) cell = kept
    $.ui.invalidate('ui.render')
    await $.command.register({ name: 'conga', description: 'Play Claude Conga', immediate: true })
    if (await server($)) await enter($, room)
    if (await $.fs.exists(adminFile($)).catch(() => false)) await $.command.register({ name: 'conga-remove', description: 'Take a drawing down from the conga line' })
    if (await isWorkingCopy($)) {
      await $.command.register({ name: 'conga-bench', description: 'Time four Claude Conga drawings (uses your plan)' })
      await $.command.register({ name: 'conga-check', description: 'Check that pictures are made and joined as they should be (no Claude)' })
    }
    void sweep($)
    // Proof that the mod loaded, and when: an app restart loads it a few seconds late.
    await note($, { loadedAt: new Date(await $.clock.now()).toString() })
    return next(e)
  })

  on('command.run', { command: 'conga' }, async ($, e) => {
    const words = e.args?.trim() ?? ''
    let said: string | undefined
    if (await server($)) {
      let to = words ? roomFrom(words) : waiting || turn ? room : EVERYONE
      if (/^new$/i.test(words)) {
        const made = await call($, 'POST', '/rooms', undefined, '')
        if (!made.room) return { text: made.error ?? 'No new line could be made.' }
        to = made.room
        said = `This is ${to}. Friends join it with /conga ${to!.replace('CONGA-', '')}`
      }
      if (!to) return { text: 'Use /conga for the line everyone is in, /conga 5412 for a line with a number, or /conga new for a line of your own.' }
      if (to !== room && turn) return { text: `Finish or cancel your turn in ${room} first.` }
      if (to !== room) leaveLine($)
      await enter($, to)
    }
    const trouble = await openGame($) ?? said
    // Nothing to say when it worked: the pane is there to see.
    return trouble ? { text: trouble } : {}
  })

  on('command.run', { command: 'conga-bench' }, async $ => {
    $.clock.after(0, () => bench($))
    return { text: `Timing ${config.bench.length} drawings. A note will show when they are done, in a minute or two.` }
  })

  on('command.run', { command: 'conga-remove' }, async ($, e) => ({ text: await takeDown($, e.args ?? '') }))

  on('command.run', { command: 'conga-check' }, async $ => ({ text: await check($) }))

  // A drawing prompt enters the chat as usual, so the app shows no "blocked" warning.
  // The game then answers its chat turn itself, below, and no request goes to the chat's model.
  on('prompt.submit', async ($, e, next) => {
    const mine = turn
    const isTyped = ['composer', 'bridge', 'sdk', 'unclassified'].includes(e.origin.kind)
    if (!mine || mine.isDev || !isTyped || e.command || e.isMeta || isForClaude(e.text)) return next(e)
    if (mine.isTimeUp) return { drop: 'Time is up. Your piece is shared as soon as Claude has drawn it.' }
    // Claude is mid-answer: this would join that answer, so it cannot be the game's.
    if (e.turnId && !gameTurns.has(e.turnId)) return { drop: 'Claude is still replying. Send this again when it has finished.' }
    const images = await readImages($, e.attachments ?? [])
    const text = e.text.trim() || 'Use this image'
    mine.waiting.push({ prompt: text, images })
    sent.push(text)
    void note($, { lastPrompt: { origin: e.origin.kind, attachments: images.length, wasMidTurn: !!e.turnId } })
    $.ui.invalidate('ui.render')
    return next(e.text.trim() ? e : { ...e, text })
  }).catch(($, e, next) => (next.called ? next(e) : { drop: 'Claude Conga could not read that prompt. Try again, or press Cancel turn.' }))

  on('turn.start', ($, e, next) => {
    if (e.agentId === undefined) {
      const mine = sent.filter(text => e.text.includes(text))
      if (mine.length) {
        gameTurns.add(e.turnId)
        for (const text of mine) sent.splice(sent.indexOf(text), 1)
      }
    }
    return next(e)
  })

  // The box takes a suggestion only once the chat turn is over.
  on('turn.complete', async ($, e, next) => {
    const answer = await next(e)
    if (turn && e.agentId === undefined) $.clock.after(300, () => suggest($))
    return answer
  })

  // Claude Code's own guess at the next message would be about code, not the drawing.
  on('prompt.suggest', async ($, e, next) => next(turn && !turn.isDev ? { ...e, text: chatBoxWords(turn) } : e))

  on('turn.step', async function* ($, e, next) {
    if (e.agentId !== undefined || !gameTurns.has(e.turnId)) return yield* next(e)
    const answer = await drawWaiting($, next.signal).catch((error: unknown) => 'Claude Conga failed: ' + String(error))
    yield { kind: 'text', index: 0, text: answer }
    yield { kind: 'stop', stopReason: 'end_turn', usage: null }
    return { turnId: e.turnId, index: e.index, answer, toolUses: [], stopReason: 'end_turn', usage: null }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'terminal') return next(e)
    const mine = turn
    if (!mine && !(await read($, isPlaying))) return next(e)
    const isMaker = await isWorkingCopy($)
    const { Box, Button, Client } = $.ui.resolve(e)
    const inLine = waiting
    // A turn that comes at once is taken for them, so while it starts there is nothing to press.
    if (!mine && inLine && !isStarting) return (
      <Box flexDirection="row" gap={2} alignItems="center">
        <Client key="bar" module="./bar.tsx" flexGrow={1} height={1} props={{ endsAt: inLine.offer?.startBy ?? null, pausedMs: null, call: config.startCall, isDrawing: false, label: inLine.offer ? yourTurn() : aheadWords(inLine.ahead) }} />
        {inLine.offer && <Button key="take" label={config.startReady} variant="primary" onPress={() => pressTake($, e.surface)} />}
        <Button key="leave" label={inLine.offer ? config.gameBar.pass : config.gameBar.leave} onPress={() => leaveLine($)} />
      </Box>
    )
    // Between turns the bar opens the game. With the start screen up there is nothing to add to it.
    if (!mine && !isStarting && await isAtStart($, e.surface)) return next(e)
    if (!mine && !isStarting) $.clock.after(0, () => { void askVersion($) })
    const isUpdating = isStarting && pressedWords === config.startUpdate
    if (!mine) return (
      <Box flexDirection="row" gap={2} alignItems="center">
        <Client key="bar" module="./bar.tsx" flexGrow={1} height={1} props={{ endsAt: null, pausedMs: null, call: config.startCall, isDrawing: isStarting, label: isUpdating ? config.startUpdating : isStarting ? config.gameBar.starting : outdated ? config.needsUpdate : config.gameBar.idle }} />
        {!isStarting && <Button key="open" label={outdated ? config.startUpdate : config.gameBar.start} variant="primary" onPress={() => outdated ? void pressUpdate($) : pressStart($)} />}
      </Box>
    )
    return (
      <Box flexDirection="row" gap={2} alignItems="center">
        <Client key="bar" module="./bar.tsx" flexGrow={1} height={1} props={{
          endsAt: mine.endsAt,
          pausedMs: mine.pausedMs ?? null,
          call: config.lastCall,
          isAsking: !!mine.isAskingToCancel,
          isDrawing: !!mine.isDrawing && !mine.isDev && !mine.isAskingToCancel,
          label: mine.isAskingToCancel ? 'Throw this drawing away?' : mine.isDev ? config.gameBar.dev : mine.isInking ? config.gameBar.inking : mine.isDrawing ? config.gameBar.drawing : mine.shown ? config.gameBar.drawn : config.gameBar.ready,
        }} />
        {isMaker && !mine.ticket && !mine.isAskingToCancel && <Button key="dev" label={mine.isDev ? 'Back to game' : 'Dev'} onPress={() => toggleDev($, mine)} />}
        {!mine.isAskingToCancel && mine.shown > 0 && <Button key="submit" label="Share" variant="primary" onPress={() => { void submit($, mine) }} />}
        {mine.isAskingToCancel && <Button key="keep" label="Keep drawing" onPress={() => { mine.isAskingToCancel = false; $.ui.invalidate('ui.render') }} />}
        {mine.isAskingToCancel
          ? <Button key="discard" label="Throw away" onPress={() => giveUp($)} />
          : <Button key="cancel" label="Cancel turn" onPress={() => {
              if (!mine.tries) return giveUp($)
              mine.isAskingToCancel = true
              $.ui.invalidate('ui.render')
            }} />}
      </Box>
    )
  })

  on('ui.close', { id: PANE }, async ($, e, next) => {
    const closed = await next(e)
    startWidth = undefined
    typedName = ''
    isTyping = false
    isUp = isLineShown = false
    $.ui.invalidate('ui.render')
    return closed
  })

  on('ui.scroll', { requestId: PANE }, async ($, e, next) => {
    if (e.origin.kind === 'person') {
      scrolls += 1
    }
    const moved = await next(e)
    // The app scrolls the pane whole, so the toggle is put back in its corner once the scrolling stops.
    const mine = ++scrollCount
    $.clock.after(120, async () => {
      if (mine !== scrollCount) return
      if (!turn) $.ui.invalidate('ui.render')
      await note($, { scrolls, lastScroll: { offset: e.offset, by: e.by, bodyRows: e.bodyRows, contentRows: e.contentRows, origin: e.origin.kind } })
    })
    return moved
  })

  on('ui.message', { requestId: PANE }, async ($, e, next) => {
    if (e.element === 'pulse') {
      const { isStill: said } = e.data as { isStill: boolean }
      if (said !== isStill) { isStill = said; $.ui.invalidate('ui.render') }
      beat($)
      return next(e)
    }
    if (e.element === 'name') {
      const { name, isSent } = e.data as { name: string; isSent?: boolean }
      typeName($, name)
      if (isSent) void pressName()
      return next(e)
    }
    const { columns, rows } = e.data as { columns: number; rows: number }
    if (e.element === 'ruler-x' && columns < RULER.columns) measured.width = RULER.widthPx / (RULER.columns - columns)
    if (e.element === 'ruler-y' && rows < RULER.rows) measured.height = RULER.heightPx / (RULER.rows - rows)
    await note($, { ruler: { ...measured }, [e.element]: { columns, rows } })
    const { width, height } = measured
    // Believe only a plausible cell; otherwise the fallback stands.
    if (width && height && width > 4 && width < 20 && height > 10 && height < 40 &&
        (Math.abs(width - cell.width) > 0.02 || Math.abs(height - cell.height) > 0.02)) {
      cell = { width, height }
      void $.store.set('cell', cell).catch(() => {})
      $.ui.invalidate('ui.render')
    }
    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    if (e.props.placement === 'widget') {
      const { Text } = $.ui.resolve(e)
      return <Text>{config.name}</Text>
    }
    if (e.surface !== 'desktop' && e.surface !== 'terminal') {
      const { Text } = $.ui.resolve(e)
      return <Text>Claude Conga needs the desktop app or a terminal that shows pictures.</Text>
    }
    const { Box, Text, Button, Image } = $.ui.resolve(e)
    isLineShown = false
    const isFull = e.props.placement === 'full'
    const size = isFull ? 'full' : 'small'

    const frame = tileBox(e.props.bodyColumns, cell)
    if (turn) {
      const mine = turn
      // While Claude sketches: the bare strip, with the pencil lines so far laid over it.
      const sketch = mine.isDrawing && e.surface === 'desktop' ? mine.sketch : undefined
      const png = (await $.fs.read(`${mine.dir}/v${sketch ? 0 : mine.shown}-${size}.png`, { as: 'bytes' })).base64
      const live = sketch && e.surface === 'desktop' && (() => {
        const { Svg } = $.ui.resolve(e)
        const height = Math.round(frame.rows * cell.height), width = Math.round((height * 16) / 9)
        return (
          <Box key="sketch" position="absolute" top={0} left={0} width={frame.columns} height={frame.rows} justifyContent="center">
            <Svg source={pencil(readSketch(sketch.text, false), { width, height, strip: mine.stripHeight, paper: config.blank })} alt="Claude's sketch so far" width={width} height={height} />
          </Box>
        )
      })()
      const hint = e.surface === 'desktop' && !mine.isDrawing && !mine.shown && !(await $.store.get('hasDrawn').catch(() => true)) && (() => {
        const { Svg } = $.ui.resolve(e)
        const top = Math.ceil((frame.rows * mine.stripHeight) / 1080), room = (frame.rows - top) * cell.height
        const width = Math.round(Math.min(e.props.bodyColumns * cell.width, (room * 600) / 290) * 0.75)
        return (
          <Box key="hint" position="absolute" top={top} left={0} width="100%" justifyContent="center">
            <Svg source={handNote(config.firstTime, width)} alt={config.firstTime.join(' ')} width={width} height={Math.round((width * 290) / 600)} />
          </Box>
        )
      })()
      return (
        <Box flexDirection="column" width="100%" minHeight={e.props.scroll.bodyRows} backgroundColor={config.background}>
          {e.surface === 'desktop' && measure($, e)}
          <Box width="100%" height={frame.rows} flexShrink={0} overflow="hidden">
            <Box position="absolute" top={0} left={frame.left} width={frame.columns} height={frame.rows}>
              <Image source={{ png }} columns={frame.columns} rows={frame.rows} alt="Your piece so far" />
              {live}
            </Box>
            {hint}
          </Box>
        </Box>
      )
    }

    const pictureWidthPx = (frame.rows * cell.height * 16) / 9
    // Until the piece is joined, or if it could not be, it is shown by itself.
    if (!isFull && finished && (finished.isJoining || finished.error)) {
      const png = (await $.fs.read(`${finished.dir}/v${finished.shown}-small.png`, { as: 'bytes' })).base64
      return (
        <Box flexDirection="column" width="100%" minHeight={e.props.scroll.bodyRows} backgroundColor={config.background}>
          <Box width="100%" height={frame.rows} flexShrink={0} overflow="hidden">
            <Box position="absolute" top={0} left={frame.left} width={frame.columns} height={frame.rows}>
              <Image source={{ png }} columns={frame.columns} rows={frame.rows} alt="Your finished piece" />
            </Box>
          </Box>
        </Box>
      )
    }
    if ((!isFull || waiting) && !finished) {
      const isShared = !!(await server($))
      if (startWidth === undefined) $.clock.after(50, () => $.ui.invalidate('ui.render')) // the bar's button changes with the panel
      startWidth = pictureWidthPx
      if (!isStarting && !isShared) askAhead($, pictureWidthPx)
      const rows = Math.max(3, e.props.scroll.bodyRows)
      const isOld = !!outdated && !waiting && (!isStarting || pressedWords === config.startUpdate)
      const isStuck = !!missing && !waiting && !isStarting
      const words = isStuck ? config.startAgain : isOld ? (isStarting ? config.startUpdating : config.startUpdate) : startLook === 'loading' ? config.startLoading : isStarting ? pressedWords : waiting?.offer ? config.startReady : config.startButton
      const inLine = waiting && !waiting.offer && !isStarting ? aheadWords(waiting.ahead) : '' // then there is nothing to press, only this to read
      const under = isStuck ? missing : waiting?.offer && !isStarting ? yourTurn() : ''
      // Asked for once: with a name kept, the field never shows again.
      const isNameless = !isStuck && !isOld && !(await readName($)) && !waiting && !isStarting, isOff = isNameless && !isName(typedName)
      const press = async () => {
        if (isStarting) return
        if (isStuck) return checkComputer($).then(() => $.ui.invalidate('ui.render'))
        if (isOld) return void pressUpdate($) // not waited for: loading the new copy waits for every press to end
        if (!playerName && !waiting) {
          if (!isName(typedName)) return
          await keepName($, typedName)
        }
        // A panel left open for days has not heard of a newer version.
        if (!waiting && isShared && await checkVersion($).catch(() => false) && outdated) return $.ui.invalidate('ui.render')
        if (!waiting || waiting.offer) void startOnce($, pictureWidthPx)
      }
      pressName = press
      const { Input } = $.ui.resolve(e)
      if (e.surface !== 'desktop') return (
        <Box width="100%" height={rows} flexDirection="column" gap={1} alignItems="center" justifyContent="center">
          <Text bold>{`${config.emblem} ${config.name}`}</Text>
          {isNameless && <Box width={28}><Input key="name" placeholder={config.nameField} onInput={text => typeName($, text)} onSubmit={text => { typeName($, text); void press() }} /></Box>}
          {inLine ? <Text>{inLine}</Text> : isOff ? <Text dimColor>{words}</Text> : <Button key="start" label={words} variant="primary" onPress={press} />}
          {under && <Text>{under}</Text>}
        </Box>
      )
      const { Client, Svg } = $.ui.resolve(e)
      scenery ??= await $.fs.read(`${$.plugin.root}/starter/room.png`, { as: 'bytes' }).then(f => f.base64, () => '')
      bands ??= await Promise.all(Array.from({ length: BANDS }, (_, i) => $.fs.read(`${$.plugin.root}/starter/room-${i + 1}.svg`))).catch(() => [])
      const bodyWidth = Math.round(e.props.bodyColumns * cell.width)
      const place = clubLayout(e.props.bodyColumns, rows, cell), { columns, rows: tall, left } = place.picture
      return (
        <Box width="100%" height={rows} overflow="hidden" backgroundColor={config.startScreen.background}>
          {measure($, e)}
          {scenery && (
            <Box key="room" position="absolute" top={0} left={left} width={columns} height={tall}>
              <Image source={{ png: scenery }} columns={columns} rows={tall} alt={config.name} />
            </Box>
          )}
          {!isStill && bands.map((band, i) => (
            <Box key={`band-${i}`} position="absolute" top={0} left={left} width={columns} height={tall}>
              <Svg source={band} alt=" " width={Math.round(columns * cell.width)} height={Math.round(tall * cell.height)} />
            </Box>
          ))}
          <Box position="absolute" top={isNameless ? Math.max(place.nameEnd, place.above - 3) : place.above} left={0} width="100%" flexDirection="column" alignItems="center" gap={1}>
            {isNameless && (
              <Box key="name-box" width={Math.round((place.button.width / cell.width) * 10) / 10} height={Math.round((place.button.height / cell.height) * 10) / 10} flexShrink={0}>
                <Box position="absolute" top={0} left={0}>
                  <Svg source={clubField(isTyping ? typedName : config.nameField, !isTyping, place.button.width, place.button.height)} alt={isTyping ? typedName || ' ' : config.nameField} width={place.button.width} height={place.button.height} />
                </Box>
                <Box position="absolute" top={0} left={0} width="100%" height="100%">
                  <Client key="name" module="./field.tsx" width="100%" height="100%" props={{ letters: config.nameLetters }} />
                </Box>
              </Box>
            )}
            {inLine ? <Svg key="in-line" source={clubWords(inLine, bodyWidth, place.button.height)} alt={inLine} width={bodyWidth} height={place.button.height} />
            : isOff ? <Svg key="start-off" source={clubButton(words, place.button.width, place.button.height, 'off', config.startScreen.button)} alt={words} width={place.button.width} height={place.button.height} />
            : <Button key="start" label={words === config.startLoading ? config.startButton : words} plain onPress={press}>
              <Svg source={clubButton(words, place.button.width, place.button.height, startLook, config.startScreen.button)} alt={words} width={place.button.width} height={place.button.height} />
            </Button>}
          </Box>
          {under && (
            <Box position="absolute" top={place.above + place.button.height / cell.height + 0.6} left={0} width="100%" height={1} justifyContent="center">
              <Text color={config.startScreen.ink}>{under}</Text>
            </Box>
          )}
        </Box>
      )
    }

    // The whole conga line, after a piece is shared or full screen. A tile is cut again when a piece joins it, hence the time in its id.
    const data = await lineDir($)
    const tiles: Tile[] = (await $.fs.list(`${data}/tiles`).catch(() => []))
      .filter(f => f.name.endsWith(`-${size}.png`))
      .map(f => ({ id: `${f.name}@${f.mtimeMs}`, file: f.name, bytes: f.size }))
      .sort((a, b) => (a.id < b.id ? -1 : 1))
    const state = await $.fs.read(`${data}/line.json`).then(text => JSON.parse(text) as { pieces: unknown[]; height: number }).catch(() => undefined)
    // The last tile is rarely full; show only the part that holds drawing.
    const lastPart = state ? (state.height - (tiles.length - 1) * config.full.height) / config.full.height : 1
    const rowsOf = (i: number) => (i === tiles.length - 1 ? Math.max(1, Math.ceil(frame.rows * lastPart)) : frame.rows)

    const { offset, bodyRows } = e.props.scroll
    const drawn = tiles.reduce((sum, _, i) => sum + rowsOf(i), 0)
    // Someone else's drawing under way: a page in pencil whose top lies over the strip it carries on from.
    const under = e.surface === 'desktop' && state && live?.sketch && live.stripHeight
      ? { items: readSketch(live.sketch), ink: inked?.sketch === live.sketch ? inked[size] : undefined, strip: live.stripHeight, top: Math.round(((state.height - live.stripHeight) / config.full.height) * frame.rows * 10) / 10 } : undefined
    const total = under ? Math.max(drawn, Math.ceil(under.top + frame.rows)) : drawn
    const lowest = Math.max(0, total - bodyRows)
    const from = landing ? lowest : offset
    isLineShown = true
    isAtEnd = from >= lowest - 1
    $.clock.after(0, () => { void watch($, e.surface) })
    if (landing) {
      // Held until the view is there, so a redraw meanwhile does not show the top.
      if (!isLanding) {
        isLanding = true
        $.clock.after(100, () => land($))
      }
    }
    const load = tilesToLoad(tiles, (from + bodyRows / 2) / frame.rows, config.imageBudgetBytes - (under?.ink?.length ?? 0) * 0.75)
    for (const id of pixels.keys()) if (!load.has(id)) pixels.delete(id)
    await Promise.all(tiles.filter(t => load.has(t.id) && !pixels.has(t.id)).map(async t => {
      pixels.set(t.id, (await $.fs.read(`${data}/tiles/${t.file}`, { as: 'bytes' })).base64)
    }))
    void note($, {
      [`seat-${isFull ? 'full' : 'dock'}`]: { surface: e.surface, bodyColumns: e.props.bodyColumns, viewport: e.viewport, scroll: e.props.scroll, box: frame, cell },
      loaded: [...load],
    })

    return (
      <Box flexDirection="column" width="100%" minHeight={e.props.scroll.bodyRows} backgroundColor={config.background}>
        {e.surface === 'desktop' && measure($, e)}
        {tiles.map((tile, i) => (
          <Box key={`tile-${i}`} width="100%" height={rowsOf(i)} flexShrink={0} overflow="hidden" backgroundColor={config.background}>
            {pixels.has(tile.id) && (
              <Box position="absolute" top={0} left={frame.left} width={frame.columns} height={frame.rows}>
                <Image source={{ png: pixels.get(tile.id)! }} columns={frame.columns} rows={frame.rows} alt={`Part ${i + 1} of the conga line`} />
              </Box>
            )}
          </Box>
        ))}
        {total > drawn && <Box key="room-below" width="100%" height={total - drawn} flexShrink={0} />}
        {under && pencilled($, e, under, frame, cell)}
        {!tiles.length && <Text color={config.ink}>Nothing drawn yet.</Text>}
      </Box>
    )
  })
}
