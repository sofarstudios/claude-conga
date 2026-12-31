import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'
import type { AtLine, InLine, Pin, Playing, Title, Ours } from '../types'
import { config } from '../config'
import { clubButton, clubCard, clubField, clubHead, clubLight, clubPlace, clubTag, NAME_FIT, roundLight } from './club'
import { handNote, hazeRows, hazeSvg, tileBox, tilesToLoad, type Cell, type Tile } from './layout'
import { cutOf, fog, pencil, readSketch, type Item } from './sketch'
import { leaveBooth, movedOn, setBooth, watchBooth } from './booth'
import { deck, freshDeck } from './deck'
import { isPlayingMusic, isSoundOn, playhead, pressSound, pulse, setDesk, findPlace, startMusic, stopMusic, warmMusic } from './player'
import { isStroke, marksPicture, type Marks } from './marks'
import { blurSvg, clearing, drawingNote, fading, glowing, hopping, layerSvg, nightLayout, paperSvg, swaying, type Layer, type Pulse, type Step } from './night'
import { BAR_KEY, barPin, barSpeaker, soundKey, toolLayout } from './stage'
import { style, styles, type Style } from './style'
import { draw, type Attached } from './draw'
import { clear, dataDir, isWorkingCopy, lineDir } from './files'
import { cutAbove, firstPage, ink, inkLive, join, start, startFrom, type Made, type Ready } from './picture'
import { dealName } from './names'
import { call, dropName, enter, EVERYONE, filedAs, hasNewFromOthers, joinReady, keepName, lookHere, numberOf, playerName, readName, readyPiece, restyle, lineName, lineFrom, server, setScreen, share, showLive, sync, tidyName, upToLast, type Live, wear } from './server'
import { check } from './check'
import { checkComputer, checkVersion, endUpdateNews, isElsewhere, isFull, isGone, missing, noticeUpdate, outdated, playedVersion, uninstallGame, updatedTo, updateGame } from './version'

const PANE = 'conga'
/** Most sessions are for work, so the game keeps out of one until /conga is typed there. Kept with the conversation. */
const isPlaying = atom({ plugin: 'conga', key: 'isPlaying' } as const, false as Playing)
/** They shared a drawing and are looking at the line. The app loads the game anew whenever its files change, and that must not throw them out. */
const isAtLine = atom({ plugin: 'conga', key: 'isAtLine' } as const, false as AtLine)
/** The line they are in, so that the game loaded anew does not put them back in everyone's. */
const isIn = atom({ plugin: 'conga', key: 'isIn' } as const, '' as InLine)
/** The game opened this session, for a line: it is only for playing. */
const isOurs = atom({ plugin: 'conga', key: 'isOurs' } as const, false as Ours)
/** Whether the button that pins this session is in the bar. */
const pin = atom({ plugin: 'conga', key: 'pin' } as const, 'none' as Pin)
const title = atom({ plugin: 'conga', key: 'title' } as const, '' as Title)
async function goTo($: EngineInterface, to: string) {
  if (to !== lineName) leaveBooth($)
  await enter($, to)
  await update($, isIn, () => to, { lasts: 'transcript' }).catch(() => {})
  void followLine($).catch(() => {})
}
// The rulers: a blank of known pixels in a known count of cells, the rest measured.
const RULER = { columns: 250, widthPx: 1200, rows: 200, heightPx: 2400 }
const blank = (wide: number, high: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${high}"></svg>`

const log: Record<string, unknown> = {}
let written = ''

// For Claude to read back: what the real pane reported.
async function note($: EngineInterface, facts: Record<string, unknown>) {
  if (isGone) return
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
      <Svg source={pencil(items, { width, height, strip, paper: style.ground, ...style.pencil, lights: style.lights })} alt="The drawing so far" width={width} height={height} />
    </Box>
  )
}

/** The same page in fog, over what `pencilled` shows while it still rolls in, since `rollsFrom`. */
function fogged($: EngineInterface, e: any, { items, strip, top }: { items: Item[]; strip: number; top: number }, rollsFrom: number | undefined, frame: { rows: number; columns: number; left: number }, cell: Cell) {
  const { Box, Svg } = $.ui.resolve(e), height = Math.round(frame.rows * cell.height), width = Math.round((height * 16) / 9)
  const key = `${rollsFrom ?? JSON.stringify(items)} ${width} ${height} ${style.word}` // while it rolls it stays as it is, or it would start again
  return (
    <Box key="fog" position="absolute" top={top} left={frame.left} width={frame.columns} height={frame.rows} justifyContent="center">
      <Svg source={once('fog', key, () => fog(pencil(items, { width, height, strip, paper: style.ground, ...style.pencil, lights: style.lights }), { ground: style.ground, blur: config.haze, strip, rollMs: rollsFrom && config.fogMs }))} alt="A drawing in the fog" width={width} height={height} />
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
  /** The version on show, being made ready to join the line. */
  ready?: { version: number; piece: Promise<Ready | undefined> }
  /** The shorthand of the version on show, for Claude to change. */
  drawn?: string
  isDrawing?: boolean
  /** What they drew on the page with the marker, for Claude to draw to. */
  marks?: Marks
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
  /** The first of its line, on bare paper. */
  /** It followed the line on show, not the start screen. */
  isAfterLine?: boolean
  isFirst?: boolean
  /** The look it is drawn in, if the server says. */
  look?: Style
  /** Held on the server, when playing with other people. */
  ticket?: string
  line?: string
  /** For those looking on: the newest sketch not sent yet, and whether one is on its way or the server cannot take any. */
  toShow?: { sketch: string; isDone: boolean }
  isShowing?: boolean
  sending?: Promise<boolean>
  cannotShow?: boolean
  /** Stops the drawing under way. */
  stop?: AbortController
}
let turn: Turn | undefined
/** In line on the server; `isElsewhere` while another window of theirs has the turn. With an offer it is this player's turn, once they press Start. `isQueued` once others were found ahead: only then do they go to the lobby. */
type Offer = { look?: Style; isFirst: boolean; ticket: string; stripHeight: number; dir: string; startBy: number; ready: Promise<Made> }
let waiting: { isElsewhere?: boolean; isQueued?: boolean; ahead?: number; by?: string; /** When the time of whoever is drawing is up, if the server says. */ until?: number; stripHeight: number; offer?: Offer } | undefined
/** What is kept of a turn on the server, so that it can be picked up again after the app was closed. */
type Held = { seenAt?: number; ticket: string; line: string; /** What `line` was called before. */ room?: string; at: string; dir?: string; stripHeight?: number; endsAt?: number; shown?: number; tries?: number; drawn?: string; isFirst?: boolean; look?: string }
/** The piece just submitted, on show until the next turn. `unsent` is its turn until the server has the drawing: should that fail, it can be sent again. */
let finished: { dir: string; stripHeight: number; shown: number; isJoining: boolean; isAfterLine?: boolean; error?: string; unsent?: Turn } | undefined
/** Set when a piece was just shared: the view starts at the newest piece. */
let landing = false
let isLanding = false
/** While the player's own drawing slides from the top of the panel, where they made it, to its place at the line's end. */
let isSliding = false
/** The screen as it was stays over the slide until that is ready under it. */
let isCovered = false
/** What the panel drew last was the whole line, and whether its end was in view. */
let isLineShown = false
let isAtEnd = false
let isWatching = false
/** The drawing above a turn's page, blurred, where the panel has room for it; nothing at the start of a line. */
type Haze = { webp: string; whole: number; shown: number }
async function hazeOf($: EngineInterface, e: any, { dir, stripHeight }: { dir: string; stripHeight: number }, frame: { rows: number }): Promise<Haze | undefined> {
  const rows = hazeRows(frame.rows, e.props.scroll.bodyRows, stripHeight + await cutAbove($, dir), config.full.height)
  if (!rows.shown) return
  const webp = await $.fs.read(`${dir}/above.webp`, { as: 'bytes' }).then(f => f.base64, () => '')
  return webp ? { webp, ...rows } : undefined
}
/** After the line, where the panel was full of something else, what is out of focus dissolves into view as one: it would come in bits. The page itself is there at once. */
const comes = (source: string, isAfterLine = false) => (isAfterLine ? fading(source, 'in') : source)
function hazed($: EngineInterface, e: any, { webp, whole, shown }: Haze, top: number, frame: { rows: number; columns: number; left: number }, cell: Cell, isAfterLine = false) {
  const { Box, Svg } = $.ui.resolve(e), height = Math.round(whole * cell.height), width = Math.round((frame.rows * cell.height * 16) / 9)
  return (
    <Box key="haze" position="absolute" top={top} left={frame.left} width={frame.columns} height={whole} justifyContent="center">
      <Svg source={comes(hazeSvg(webp, width, height, shown * cell.height), isAfterLine)} alt="The drawing above, too blurred to make out" width={width} height={height} />
    </Box>
  )
}

/** The start screen's pictures, read once: the room in layers, the name's two words and the room out of focus. */
const ART = { beams: 'room-beams', glow: 'room-glow', flecks: 'room-flecks', 'flecks-2': 'room-flecks-2', ball: 'room-ball', turning: 'room-ball-turning', blur: 'room-blur', paper: 'paper', 'name-1': 'name-1', 'name-2': 'name-2' }
let art: Promise<Record<keyof typeof ART, string>> | undefined
function readArt($: EngineInterface) {
  return (art ??= Promise.all(Object.entries(ART).map(async ([key, file]) => [key, await $.fs.read(`${$.plugin.root}/starter/${file}.svg`).catch(() => '')])).then(all => Object.fromEntries(all)))
}

/** Which step of the start the panel shows, and the one it came from while things still move. Nothing once it shows something else. */
let seen: { step: Step; from?: Step; isThere: boolean; isOwnIn?: boolean} | undefined
/** Each layer as it was last drawn: one that stays where it is stays as it is, so that it never starts again. */
const layers: Record<string, { key: string; to: ReturnType<ReturnType<typeof nightLayout>['at']>; size: string; source: string }> = {}
/** What wobbles or counts down, as last drawn. It is only drawn anew when what it shows has changed, or it would start again and flicker. */
const drawnOnce = new Map<string, { key: string; source: string }>()
function once(name: string, key: string, make: () => string) {
  const was = drawnOnce.get(name)
  if (was?.key === key) return was.source
  const source = make()
  drawnOnce.set(name, { key, source })
  return source
}
/** They pressed Play with no name yet: from then on the panel keeps one and the same screen until their turn, with the name and the button on it. */
let hasPlayed = false
/** The music waits until they ask for the game, by /conga or a press; a panel that only comes back with the app stays quiet. From then on it plays over every screen, until they turn it off. */
let isParty = false
let isInRoom = false
/** They came to the lobby from the line, so the room dissolves into view as one. */
let isRoomNew = false
let isDeckOpen = false
// The line's look changes under nobody's hands, and everything with it at once: also what was inked of the drawing under way.
setScreen({ isShown: () => !!turn || !!finished, isBusy: () => !!turn || !!waiting?.offer || !!finished?.isJoining || !!finished?.unsent || landing, onWorn: () => { inked = undefined; if (isAtEnd) landing = true } })
setBooth(() => isDeckOpen, () => isDeckOpen && isUp)
setDesk(movedOn)
/** The turn that was offered while the sound tool was open, which shut it once. */
let offered: unknown
/** The room's sound button as last drawn, or its waves would start again whenever something else changes. */
let speaker: { key: string; source: string } | undefined
async function soundPicture($: EngineInterface, looks: string, draw: (isOn: boolean, at?: number) => string) {
  const { isMoving, at, beat } = playhead(await $.clock.now()), isOn = isPlayingMusic(), key = `${looks} ${isOn} ${isMoving} ${beat}`
  return (speaker?.key === key ? speaker : (speaker = { key, source: draw(isOn, isMoving ? at : undefined) })).source
}
/** The sound button, on the start screen and in the bar: on or off, and in the chat how to do more with it. */
async function switchSound($: EngineInterface) {
  const isOn = !isPlayingMusic()
  isParty = true
  const now = isOn ? 'on' : 'off'
  void $.ui.place({ id: `sound-${now}-${await $.clock.now()}` }).catch(() => undefined).then(placed => { if (!placed?.isPlaced) $.ui.log(signed(config.command.sound[now].replace(/`/g, ''))) })
  await pressSound($, isOn)
  $.ui.invalidate('ui.render')
}
/** What the buttons that the game draws do, as last shown. */
const presses: Record<string, (() => void) | undefined> = {}
/** A button of the game's own: a picture that lights up under the pointer, and over it what hears the press. The app's Button puts a see-through box round it. Without `onPress` it is only the picture; not `isLit`, it is grey or loading, and stays as it is under the pointer. The pointer itself stays an arrow, for the app lets nothing change it. */
function ownButton($: EngineInterface, e: any, cell: Cell, key: string, label: string, picture: unknown, width: number, height: number, onPress?: () => void, isLit = true) {
  const { Box, Svg, Client } = $.ui.resolve(e), columns = width / cell.width, rows = height / cell.height
  if (!onPress) return <Box width={columns} height={rows} flexShrink={0}>{picture}</Box>
  presses[key] = onPress
  return (
    <Box key={`${key}-press`} width={columns} height={rows} flexShrink={0}>
      {picture}
      {isLit && <Box position="absolute" top={0} left={0} display="none" hover={{ display: 'flex' }}><Svg source={(key === 'sound' ? roundLight : clubLight)(width, height)} alt=" " width={width} height={height} /></Box>}
      <Box position="absolute" top={0} left={0} width="100%" height="100%"><Client key={key} module="./press.tsx" width="100%" height="100%" props={{ columns, rows, label }} /></Box>
    </Box>
  )
}
function openDeck($: EngineInterface) {
  isDeckOpen = isParty = true
  watchBooth($); freshDeck(); warmMusic($, true); $.ui.invalidate('ui.render')
}
function closeDeck($: EngineInterface) { isDeckOpen = false; $.ui.invalidate('ui.render') }
/** The tool's Play: to the game, whatever is under the tool. On the first screen that is what its own Play does. */
function playOn($: EngineInterface) {
  closeDeck($)
  if (isInRoom && seen?.step === 0 && !outdated && !missing) void pressName()
}
/** The sound tool over whatever the panel shows, in the part of it that is in view. */
async function deckOver($: EngineInterface, e: any, cell: Cell, isStill: boolean, top: number) {
  const { Box } = $.ui.resolve(e)
  return isDeckOpen && <Box key="tool" position="absolute" top={top} left={0} width="100%" height={Math.max(3, e.props.scroll.bodyRows)} overflow="hidden">{await deck($, e, cell, isStill, () => closeDeck($), words => tell($, words))}</Box>
}

function leaveNight() {
  hasPlayed = false
  isInRoom = isDeckOpen = false
  freshDeck()
  seen = undefined
  for (const key of Object.keys(layers)) delete layers[key]
  drawnOnce.clear()
}
function toStep($: EngineInterface, step: Step, isStill: boolean) {
  if (seen?.step === step) return seen
  const mine: NonNullable<typeof seen> = seen = { step, from: isStill ? undefined : seen?.step, isThere: isStill }
  if (isStill || (mine.from === undefined && step !== 2)) return mine
  $.clock.after(config.goMs + 250, () => {
    if (seen !== mine) return
    mine.from = undefined
    mine.isThere = true
    $.ui.invalidate('ui.render')
  })
  return mine
}
/** The room's layers for a step, each on its way there from where it was. */
async function nightLayers($: EngineInterface, e: any, step: Step, names: Layer[], width: number, height: number, isStill: boolean, beat?: Pulse) {
  const { Box, Svg } = $.ui.resolve(e), pictures = await readArt($), { at } = nightLayout(width, height), size = `${width} ${height}`
  if (!beat) delete layers.glow // next time it starts from where the music is then
  return names.map(name => {
    const file = name === 'ball' && !isStill ? 'turning' : name, to = at(name, step), key = `${JSON.stringify(to)} ${size} ${file} ${!beat ? '' : name === 'glow' ? `${beat.kicks} ${beat.beat}` : name.startsWith('flecks') ? `beat ${beat.beat}` : ''}`, was = layers[name]
    if (was?.key !== key && pictures[file]) layers[name] = { key, to, size, source: layerSvg(beat && name === 'glow' ? glowing(pictures[file], beat) : beat && name.startsWith('flecks') ? hopping(pictures[file], beat) : pictures[file], to, was?.size === size && !isStill && JSON.stringify(was.to) !== JSON.stringify(to) ? was.to : undefined, width, height) }
    // Where the name was there is room for more of them, once it has gone.
    if (name === 'flecks-2' && !was && layers[name] && !isStill) layers[name]!.source = fading(layers[name]!.source, 'in')
    const source = layers[name] && comes(layers[name]!.source, isRoomNew && step === 2)
    return source && <Box key={`layer-${name}`} position="absolute" top={0} left={0}><Svg source={source} alt={name === 'name-1' ? 'Claude' : name === 'name-2' ? 'Conga' : ' '} width={width} height={height} /></Box>
  })
}
/** What is behind the blurred drawing above: the room out of focus, or paper on a line that is drawn on paper. */
const behind = async ($: EngineInterface, look: Style) => { const { paper, blur } = await readArt($); return look.isPaper ? paperSvg(paper) : blur }
/** Bare paper, with the texture the drawings have. A line that is not on paper has only its colour. */
async function bare($: EngineInterface, e: any, rows: number, cell: Cell, look: Style) {
  const { Svg } = $.ui.resolve(e), width = Math.round(e.props.bodyColumns * cell.width), height = Math.round(rows * cell.height)
  return look.isPaper && height > 0 && <Svg source={paperSvg((await readArt($)).paper).replace('<svg ', `<svg width="${width}" height="${height}" `)} alt=" " width={width} height={height} />
}
/** That, as far down as the drawing above is shown. */
async function roomBlur($: EngineInterface, e: any, rows: number, cell: Cell, look: Style, isAfterLine = false) {
  const { Box, Svg } = $.ui.resolve(e), blur = await behind($, look), width = Math.round(e.props.bodyColumns * cell.width), height = Math.round(e.props.scroll.bodyRows * cell.height)
  return blur && <Box key="room-blur" position="absolute" top={0} left={0} width="100%" height={rows} overflow="hidden"><Svg source={comes(blurSvg(blur, width, height), isAfterLine)} alt=" " width={width} height={height} /></Box>
}

/** What was over the page of a turn, just as `roomBlur` and `hazed` showed it, dissolving as the drawing slides: the line itself is under it. */
async function clears($: EngineInterface, e: any, { webp, whole, shown }: Haze, frame: { rows: number; columns: number; left: number }, cell: Cell) {
  const { Box, Svg } = $.ui.resolve(e), blur = await behind($, style), width = Math.round(e.props.bodyColumns * cell.width), height = Math.round(e.props.scroll.bodyRows * cell.height)
  const tall = Math.round(whole * cell.height), wide = Math.round((frame.rows * cell.height * 16) / 9), at = { x: frame.left * cell.width + (frame.columns * cell.width - wide) / 2, y: (shown - whole) * cell.height }
  const source = clearing(blur ? blurSvg(blur, width, height) : '', hazeSvg(webp, wide, tall, shown * cell.height), at, width, height, config.slideMs, config.slideWaitMs)
  return <Box key="clears" position="absolute" top={-shown} left={0} width="100%" height={shown} overflow="hidden"><Svg source={source} alt=" " width={width} height={height} /></Box>
}

/** From the panel's edges to the button in its lower corner. */
const EDGE = 14
/** The disco room's own buttons: sound on and off in the lower corner, and the ball itself, a secret way to the sound tool, see deck.tsx. Over a drawing there is nothing. */
async function corner($: EngineInterface, e: any, cell: Cell, width: number, height: number, ball: { x: number; y: number; size: number }) {
  const { Box, Svg, Client } = $.ui.resolve(e), edge = EDGE, l = toolLayout(width, height), { w: wide, h: tall } = l.play
  const lamp = Math.round(ball.size)
  return [
    <Box key="ball-box" position="absolute" top={ball.y / cell.height} left={ball.x / cell.width} width={lamp / cell.width} height={lamp / cell.height}>
      <Box position="absolute" top={0} left={0} display="none" hover={{ display: 'flex' }}><Svg source={roundLight(lamp, lamp)} alt=" " width={lamp} height={lamp} /></Box>
      <Client key="ball" module="./ball.tsx" width={lamp / cell.width} height={lamp / cell.height} props={{ columns: lamp / cell.width, rows: lamp / cell.height }} />
    </Box>,
    <Box key="sound-box" position="absolute" top={Math.max(3, e.props.scroll.bodyRows) - (tall + edge) / cell.height} left={e.props.bodyColumns - (edge + wide) / cell.width}>
      {ownButton($, e, cell, 'sound', isPlayingMusic() ? 'Sound Off' : 'Sound On', <Svg source={await soundPicture($, `${width} ${height}`, (isOn, at) => soundKey(l, isOn, at))} alt="Sound" width={wide} height={tall} />, wide, tall, () => { void switchSound($) })}
    </Box>,
  ]
}

/** Someone else's drawing under way, shown in pencil at the end of the line. */
let live: Live | undefined
/** That drawing in ink, once Claude has stopped drawing, and for how many looks the sketch has stayed as it is. */
let inked: { sketch: string; ink?: string } | undefined
let sameFor = 0
/** While the line moves up to make room for the page of whoever has begun. */
let isRising = false
/** The page that rises is in the cover only once that has its place at the start: until then it would lie over the drawing. */
let isPageIn = false
/** Whose name the page under way last said, so that it comes into view once for each and does not blink when only the time changes. */
let noted: string | undefined

/** Whether they watch the line and draw after whoever draws now, so that they may not see that drawing. */
const isNextUp = () => !!finished && !!waiting && (!!waiting.offer || (!!waiting.isQueued && !waiting.ahead))
/** Since when that page is in fog: it rolls in over a drawing they had been watching, and is there from the first line of any other. */
let foggedAt: number | undefined

let lookNow = () => {}
/** Looks for new pieces while the line is on screen, and stops by itself when it is not. */
async function watch($: EngineInterface) {
  if (isWatching) return
  isWatching = true
  if (!(await server($))) return // played alone, nobody else adds to it: never asked again
  const isOn = () => isLineShown && !turn && (!waiting || (!!finished && !waiting.offer)) && !isStarting && isUp
  let quiet = 0, worn = style, last = 0, isBusy = false
  const later = (ms: number) => { const mine = ++last; $.clock.after(ms, () => { if (mine === last) void look() }) }
  // The panel is back on screen: not only at the next look, which may be a minute away.
  lookNow = () => { if (isWatching && !isBusy) { last++; quiet = 0; void look() } }
  const look = async () => {
    isBusy = true
    try { await lookOnce() } finally { isBusy = false }
  }
  const lookOnce = async () => {
    if (isLineShown && isStarting) return later(config.drawingMs) // they pressed Get In Line: what is on show stays as it is until there is something else to show
    if (!isOn()) { // the next time the line is drawn, this starts again
      isWatching = false
      if (waiting?.offer && finished) return // the page they carry on stays, in its fog, until they do
      if (live) $.ui.invalidate('ui.render') // the bar may still say that someone is drawing
      live = undefined
      return
    }
    quiet++
    // Whoever is next does not get to see the drawing they carry on: once it is shared, its page stays in the fog.
    await sync($, isTaken => isOn() && (isTaken || !isNextUp()), () => {
      quiet = 0
      live = live?.isBehind ? { ...live, sketch: undefined } : undefined // it is this piece now
      stranger = ''
      if (!isOn()) return
      // Someone at the end is taken to the new piece; someone looking further up is left where they are.
      if (isAtEnd) landing = true
      $.ui.invalidate('ui.render')
    }, now => {
      if (now.isTaken) quiet = 0
      if (now.isBehind) {
        now.endsAt = steady(live?.endsAt, now.endsAt)
        live = { ...now, sketch: live?.sketch, stripHeight: live?.stripHeight, isDone: true } // the drawing they were watching stays until it is there as a piece
        return $.ui.invalidate('ui.render')
      }
      if (live?.isBehind) { live = undefined; $.ui.invalidate('ui.render') } // now there is a place for their page
      sameFor = now.sketch === live?.sketch ? sameFor + 1 : 0
      // As soon as someone has the turn there is a page for them below the last piece, and whoever is at the end is taken there.
      if (now.isTaken && !live?.isTaken && isAtEnd) landing = isRising = true
      if (!now.isTaken && !live?.isTaken) stranger = ''
      const isNews = (now.isTaken && drawing(now.by)) !== (!!live?.isTaken && drawing(live.by)) || steady(live?.endsAt, now.endsAt) !== live?.endsAt || worn !== style // the bar and the page say who is drawing, and the line may have another look
      if (worn !== style && isAtEnd) landing = true
      worn = style
      now.endsAt = steady(live?.endsAt, now.endsAt)
      live = now
      if (!sameFor || isNews) $.ui.invalidate('ui.render')
      // Claude has stopped, so it is inked, as it is for the person drawing. An older game never says so: then it is when nothing has changed for a while.
      const { sketch, stripHeight, isDone } = now
      if (!(isDone || sameFor >= 5) || !sketch || !stripHeight || inked?.sketch === sketch) return
      const mine = inked = { sketch } as { sketch: string; ink?: string }
      void lineDir($).then(dir => inkLive($, dir, sketch, stripHeight)).then(ink => {
        mine.ink = ink
        if (live?.sketch === sketch) $.ui.invalidate('ui.render')
      }).catch(() => {}) // the pencil stays
    })
    later(live?.sketch && !live.isDone ? config.drawingMs : live?.isTaken ? config.liveMs : (lineName === EVERYONE ? config.watchMs : config.watchOwnMs) * (quiet > 60 ? 6 : 1))
  }
  await look()
}
/** Prompts let into the chat for the game, until the chat turn that carries them starts. */
const sent: string[] = []
/** The chat turn Claude itself is answering. Until it is over a drawing prompt cannot be taken, so nobody gets in line. */
let chatTurn: string | undefined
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
  mine.sending = showLive($, mine.ticket, next.sketch, mine.line!, next.isDone)
  if (!(await mine.sending)) return void (mine.cannotShow = true)
  $.clock.after(config.liveMs, () => {
    mine.isShowing = false
    if (turn === mine && mine.toShow) void showOthers($, mine, mine.toShow.sketch, mine.toShow.isDone)
  })
}

/** The lines this player has drawn in, newest last: in each new one the first-time note shows again. */
async function drawnIn($: EngineInterface): Promise<string[]> {
  const kept = await $.store.get('drawnIn').catch(() => undefined) as string[] | undefined
  return kept ?? (await $.store.get('hasDrawn').catch(() => true) ? [EVERYONE, 'alone'] : []) // hasDrawn: from before there were lines to tell apart
}
async function markDrawn($: EngineInterface, where = 'alone') {
  const lines = await drawnIn($)
  if (!lines.includes(where)) await $.store.set('drawnIn', [...lines, where].slice(-100)).catch(() => {})
}

/** Draws every prompt that is waiting, together, and says in a line how it went. */
async function drawWaiting($: EngineInterface, stopped: AbortSignal | undefined): Promise<string> {
  while (turn?.isDrawing && underway) await underway // one that the Draw button began
  const now = drawNow($, stopped)
  underway = now.catch(() => {})
  return now
}
let underway: Promise<unknown> | undefined
/** The Draw button: Claude draws to the marks, and to what stands in the chat box, if anything does. */
async function pressDraw($: EngineInterface, mine: Turn) {
  if (mine.isDrawing || mine.isTimeUp || mine.waiting.length) return
  mine.waiting.push({ prompt: '', images: [] })
  const box = await $.prompt.read().catch(() => undefined), typed = box?.text.trim() ?? ''
  if (typed && !typed.startsWith('/') && !isForClaude(typed)) {
    mine.waiting.at(-1)!.prompt = typed
    await $.prompt.fill({ text: '' }).catch(() => {})
  }
  if (turn !== mine) return
  const before = mine.shown, said = await drawWaiting($, undefined)
  if (turn !== mine) return
  if (mine.shown === before) tell($, said)
  void suggest($)
}
async function drawNow($: EngineInterface, stopped: AbortSignal | undefined): Promise<string> {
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
  if (mine.ticket) void call($, 'POST', `/turns/${mine.ticket}/keep`, undefined, mine.line) // it may end a little late
  void markDrawn($, mine.line) // the first-time note has done its job in this line
  mine.isInking = false
  mine.sketch = undefined
  const sketchTimes: number[] = []
  $.ui.invalidate('ui.render')
  const drawn = await draw($, {
    dir: mine.dir, version, stripHeight: mine.stripHeight, sketch: mine.drawn, isFirst: mine.isFirst,
    look: () => mine.look ?? style,
    prompt: batch.map(b => b.prompt).filter(Boolean).join('\nThen: '), marks: mine.marks, images, signal: stop.signal,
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
    mine.marks = undefined
    getReady($, mine)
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
/** 1st, 2nd, 3rd, 4th, 11th, 21st. */
const nth = (place: number) => place + ((place % 100 > 10 && place % 100 < 14) ? 'th' : ['th', 'st', 'nd', 'rd'][place % 10] ?? 'th')
const aheadLines = (ahead = 0) => (ahead ? config.lobby.more : config.lobby.next).map(line => line.replace('{n}', nth(ahead + 1)))
/** The same in the bar, where nothing ends in a full stop. */
const aheadWords = (ahead?: number) => (ahead ? aheadLines(ahead).join(' ').replace(/\.$/, '') : config.lobby.nextInBar)
/** What someone who gave no name is called while they draw: nobody is just someone. */
let stranger = ''
const nameOf = (by?: string) => by || (stranger ||= dealName())
/** For a clock that is someone else's: it never hurries whoever looks on. */
const calm = { orangeMs: -1, redMs: -1, alertMs: -1, words: '', alert: '' }
/** When their time is up: each answer from the server says so a little differently, and a clock on show is left alone for that. */
const steady = (was: number | undefined, is: number | undefined) => (was !== undefined && is !== undefined && Math.abs(was - is) < 2000 ? was : is)
/** The line they are in, as they would type it. */
const lineSaid = (where = lineName) => `/conga ${where === EVERYONE ? 'main' : numberOf(where)}`
const hereWords = () => config.here.replace('{line}', lineSaid())
/** Who has the turn, by the name they go by. */
const drawing = (by?: string) => config.gameBar.someone.replace('{name}', nameOf(by))
/** Uses the name they gave; without one, as after an update mid-turn, it just says so. */
const yourTurn = () => (playerName ? config.gameBar.yours.replace('{name}', playerName) : config.gameBar.yours.replace(' {name}', ''))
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
  $.ui.log(`Claude Conga: ${results.filter((r: any) => r.ok).length} of ${results.length} timed drawings worked.`)
}

function endTurn($: EngineInterface) {
  turn?.stop?.abort()
  turn = undefined
  $.ui.invalidate('ui.render')
}

/** Ends a turn with nothing to show for it. The next person need not wait for its time to run out. */
function giveUp($: EngineInterface) {
  if (turn?.ticket) letGo($, turn.ticket, turn.line)
  endTurn($)
}

/** Leaves the line with a drawing that could not be shared. */
function throwAway($: EngineInterface) {
  const mine = finished?.unsent
  finished = undefined
  news = ''
  if (mine?.ticket) letGo($, mine.ticket, mine.line)
  $.ui.invalidate('ui.render')
}

function letGo($: EngineInterface, ticket: string, where = lineName) {
  void call($, 'DELETE', `/turns/${ticket}`, undefined, where)
  dropHeld($)
}

/** The store is shared by every window, so each keeps its turn under a key of its own. The transcript's path stays the same when the game is reloaded or the session is opened again. */
let heldKey: Promise<string> | undefined
function myHeldKey($: EngineInterface) {
  return (heldKey ??= $.session.info().then(i => i.transcriptPath, () => '').then(path => `held:${path || Math.random()}`))
}
let holding: Held | undefined
/** Keeps the turn, and says every few seconds that this window is still there, so that no other takes the turn for one left behind. */
async function hold($: EngineInterface, held: Held) {
  holding = held
  const key = await myHeldKey($), seenAt = await $.clock.now()
  if (holding !== held) return
  await $.store.set(key, { ...held, seenAt }).catch(() => {})
  $.clock.after(config.heldMs, () => { if (holding === held) void hold($, held) })
}
function dropHeld($: EngineInterface) {
  holding = undefined
  void myHeldKey($).then(key => $.store.delete(key)).catch(() => {})
}

async function keepHeld($: EngineInterface, { ticket, line, dir, stripHeight, endsAt, shown, tries, drawn, isFirst, look }: Turn) {
  if (ticket) await hold($, { ticket, line: line!, at: await filedAs($), dir, stripHeight, endsAt, shown, tries, drawn, isFirst, look: look?.word })
}

/** Turns left open when the app was closed or the game reloaded: the first there is time for is carried on, and the others are given back. Those of windows still open are left alone. */
async function pickUp($: EngineInterface) {
  const mine = await myHeldKey($), keys = (await $.store.keys().catch(() => [])).filter(key => key === 'held' || key.startsWith('held:')) // `held` is from before windows were told apart
  for (const key of keys) {
    const kept = await $.store.get(key).catch(() => undefined) as Held | undefined, held = kept && { ...kept, line: kept.line ?? kept.room! }
    if (!held || held.at !== await filedAs($)) continue
    if (key !== mine && (await $.clock.now()) - (held.seenAt ?? -Infinity) < config.goneMs) continue
    await $.store.delete(key).catch(() => {}) // it is this window's to settle now
    if (await carryOn($, held)) return true
  }
  return false
}
async function carryOn($: EngineInterface, held: Held) {
  const now = await $.clock.now()
  // After a restart the game is in everyone's line again; a line asked for by number is what they want now.
  if ((held.line !== lineName && lineName !== EVERYONE) || !held.dir || (held.endsAt ?? 0) < now + 5000) {
    void call($, 'DELETE', `/turns/${held.ticket}`, undefined, held.line)
    return false
  }
  const said = await call($, 'POST', `/turns/${held.ticket}/here`, undefined, held.line)
  if (said.status === 0) { // the turn may still be there: nothing is thrown away
    await $.store.set(await myHeldKey($), held).catch(() => {})
    tell($, said.error!)
    return true
  }
  if (said.status !== 200) {
    tell($, 'Your last turn went to the next person.')
    return false
  }
  if (held.line !== lineName) await goTo($, held.line)
  const look = Object.values(styles).find(s => s.word === held.look)
  if (look) await wear($, look)
  const mine: Turn = { look, ticket: held.ticket, line: lineName, dir: held.dir, stripHeight: held.stripHeight!, endsAt: held.endsAt!, shown: held.shown ?? 0, tries: held.tries ?? 0, drawn: held.drawn, isFirst: held.isFirst, waiting: [], alarm: 0 }
  open($, mine, mine.endsAt - now)
  await keepHeld($, mine)
  return true
}

/** Asks the server for a turn: it is theirs at once if nobody is drawing, or they wait in line. */
async function getInLine($: EngineInterface, pictureWidthPx: number, isOwn = false) {
  if (waiting) return
  if (!isOwn && await pickUp($)) return
  const mine = waiting = { stripHeight: stripFor(pictureWidthPx) } as NonNullable<typeof waiting>
  const trouble = await askTurn($, mine)
  if (trouble) { if (waiting === mine) waiting = undefined; if (!isRefused) snag = trouble[0]!.toUpperCase() + trouble.slice(1); return tell($, trouble) }
  // They pressed the button a moment ago, so they are here: no need to press again.
  if (mine.offer) return takeTurn($, mine)
  if (!finished) void sync($, () => waiting === mine && !mine.offer) // over the line it is watched already. This is so that the line is ready to show after their turn
}

/** A refused name is said so in the field for a moment, and then it asks for another. */
async function backToYourName($: EngineInterface) {
  await $.clock.sleep(config.nameNoMs)
  if (!isRefused) return
  isRefused = false
  $.ui.invalidate('ui.render')
}

/** One question to the server, and the next one set. Gives back why it cannot go on. */
async function askTurn($: EngineInterface, mine: NonNullable<typeof waiting>): Promise<string | undefined> {
  await readName($) // after a reload at the line nothing has asked for it yet
  const where = lineName, said = await call($, 'POST', '/turns', { stripHeight: mine.stripHeight, isHeld: true, ...(playerName && { name: playerName }) })
  if (waiting !== mine) { // they left the line meanwhile
    if (said.status === 200) void call($, 'DELETE', `/turns/${said.ticket}`, undefined, where) // they may be in another line by now, with a turn of its own
    return
  }
  if (said.isNameRefused) {
    await dropName($)
    typedName = ''; isTyping = false; isRefused = isDealt = hasPlayed = true
    dealt = { name: '', count: dealt.count + 1 } // the field starts empty
    if (finished) { // asked for from the line, which has no field
      finished = undefined
      void update($, isAtLine, () => false)
    }
    void backToYourName($)
    return config.nameRefused
  }
  if (mine.isElsewhere !== (said.status === 409)) { mine.isElsewhere = said.status === 409; $.ui.invalidate('ui.render') }
  if (said.status === 409) return 'you already have a turn in this line, perhaps in another window. It frees up within a few minutes.'
  if (said.status !== 200 && said.status !== 202) return said.error ?? 'the conga line did not answer.'
  if (said.status === 200) {
    const now = await $.clock.now(), dir = `${await dataDir($)}/turns/${now}`
    const look = finished ? style : lookHere(said.style) // over the line, all stays in the look that is on show, and changes with it later
    if (!finished) await wear($, look)
    mine.offer = { look, isFirst: !said.from, ticket: said.ticket, stripHeight: said.stripHeight, dir, startBy: now + said.msLeft, ready: startFrom($, said.from, said.stripHeight, dir) }
    await hold($, { ticket: said.ticket, line: lineName, at: await filedAs($) })
    if (seenAt) void callBackTo($, mine)
    if (finished && mine.isQueued) void showNext($, mine, said.from)
  } else {
    mine.isQueued = true
    hasPlayed = false
    mine.ahead = said.ahead
    if (mine.by !== (said.by || undefined)) { mine.by = said.by || undefined; mine.until = undefined }
    mine.until = typeof said.msLeft === 'number' ? steady(mine.until, (await $.clock.now()) + said.msLeft) : undefined
    $.clock.after(config.askMs, () => void askAgain($, mine))
  }
  $.ui.invalidate('ui.render')
}

/** Puts the page they are about to carry on at the end of the line they look at, in its fog. It is there already if they watched it being drawn; not if the panel was off screen, or they were further back in line. */
async function showNext($: EngineInterface, mine: NonNullable<typeof waiting>, sketch: string | null) {
  const isWanted = () => waiting === mine && !!finished, stripHeight = await upToLast($, isWanted)
  if (!isWanted() || (live?.sketch && !live.isBehind && stripHeight)) return
  // In fog from the start: they have not been watching it.
  if (stripHeight && sketch) foggedAt = -Infinity
  live = { isTaken: true, by: mine.by, ...(stripHeight && sketch ? { sketch, stripHeight, isDone: true } : {}) } // without a drawing it is a bare page
  if (isAtEnd) landing = true
  $.ui.invalidate('ui.render')
}

/** News for the player, in the game bar for a while in place of its usual words. The game never shows a pop-up. */
let news = ''
function tell($: EngineInterface, words: string): void {
  news = words[0]!.toUpperCase() + words.slice(1)
  const mine = news
  $.ui.invalidate('ui.render')
  $.clock.after(config.newsMs, () => {
    if (news !== mine) return
    news = ''
    $.ui.invalidate('ui.render')
  })
}

/** Tells the server, until the turn is over, that the player is still there. A call that fails is simply made again. */
function checkIn($: EngineInterface, mine: Turn) {
  $.clock.after(config.hereMs, async () => {
    if (turn !== mine && finished?.unsent !== mine) return
    const said = await call($, 'POST', `/turns/${mine.ticket}/here`, undefined, mine.line)
    if (finished?.unsent === mine) { // sending it again settles whether it had arrived, or is too late
      if (said.status === 410 && !finished.isJoining) return void sendAgain($)
      return checkIn($, mine)
    }
    if (turn !== mine) return
    // Near the end the turn may be over there and not here: then sharing settles it.
    if (said.status === 410 && !mine.isTimeUp && (await $.clock.now()) < mine.endsAt) {
      dropHeld($)
      endTurn($)
      return tell($, 'We lost touch, so your turn went to the next person.')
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
  $.clock.after(mine.offer.startBy - (await $.clock.now()), () => {
    if (waiting !== mine) return
    leaveLine($)
    tell($, 'Your turn went to the next person in line.')
  })
}

function leaveLine($: EngineInterface) {
  const mine = waiting
  hasPlayed = isRoomNew = false // back to Play
  waiting = undefined
  if (mine?.offer) letGo($, mine.offer.ticket)
  else if (mine) void call($, 'DELETE', '/turns')
  $.ui.invalidate('ui.render')
}

/** The clock starts here, once the strip is ready to look at. */
async function takeTurn($: EngineInterface, mine: NonNullable<typeof waiting>) {
  const { ticket, dir, stripHeight, ready, isFirst, look } = mine.offer!, made = await ready
  if (waiting !== mine) return
  const said = made.ok ? await call($, 'POST', `/turns/${ticket}/start`) : { status: 0, error: made.error }
  if (waiting !== mine) return
  if (said.status !== 200) { leaveLine($); return tell($, 'Could not start: ' + said.error) }
  waiting = undefined
  open($, { ticket, line: lineName, dir, stripHeight, isFirst, look, endsAt: (await $.clock.now()) + said.msLeft, shown: 0, tries: 0, waiting: [], alarm: 0 }, said.msLeft)
  await keepHeld($, turn!)
}

/** /conga style: the whole line is shown in another look, by everyone in it. A page under way keeps its own until it is shared. */
async function changeStyle($: EngineInterface, said: string) {
  const { how, done } = config.command.style, word = said.trim().replace(/\s+/g, '-')
  const to = Object.values(styles).find(look => look.word === word)
  if (!to) return how
  const trouble = await restyle($, to)
  if (trouble) return trouble
  void sync($)
  $.ui.invalidate('ui.render')
  return done.replace('{line}', lineName === EVERYONE ? 'The main line' : `Line ${numberOf(lineName)}`).replace('{name}', to.name)
}

/** A new line, where nobody is ahead, in a session of its own: here they keep their place, and can start as many as they like. Where the app opens no session they leave this line for it. If none can be made, they keep their place too. */
async function ownLine($: EngineInterface, pictureWidthPx: number) {
  const made = await call($, 'POST', '/rooms', undefined, '')
  if (!made.room) return tell($, made.error ?? 'No new line could be made.')
  if (await lineSession($, made.room)) {
    await followLine($, true)
    return tell($, forLine(config.lineSession.news, made.room))
  }
  leaveLine($)
  await goTo($, made.room)
  await getInLine($, pictureWidthPx, true)
}

/** Says in the chat how friends can come: a row with the command, then one with the link, which is copied too. A row's id holds all it needs, so it can be drawn again after a reload. */
async function invite($: EngineInterface, surface: string, to: string) {
  const link = linkTo(await server($), to)
  const { isCopied } = await $.ui.copy({ text: link, surface } as any).catch(() => ({ isCopied: false }))
  const now = await $.clock.now()
  for (const row of ['tell', 'link'] as const) {
    const placed = await $.ui.place({ id: `invite-${to}-${row}-${now}` }).catch(() => undefined)
    if (!placed?.isPlaced) $.ui.log(inviteWords(row, to, link).replace(/\[(.*?)\]\((.*?)\)/, '$1: $2').replace(/`/g, ''))
  }
  if (isCopied) tell($, config.inviteCopied)
}
const inviteWords = (row: 'tell' | 'link', to: string, link: string) => config.invited[row].replace('{number}', numberOf(to)).replace('{link}', link)
const linkTo = (at: string, to: string) => `${at}/${numberOf(to)}`

let isStarting = false
/** How the start button looks: it says Loading from the press on. */
let startLook: 'rest' | 'loading' = 'rest'
/** The words on the button that was pressed: they stay until it says Loading. */
let pressedWords: string = config.startButton
/** Their place in the line they are leaving for one of their own: the lobby stays as it is until the new one is there. */
let leaving: typeof waiting
let scrollCount = 0
/** A press that is waited for gets a spinner from the app, so Start is not; a second press meanwhile does nothing. */
async function startOnce($: EngineInterface, pictureWidthPx: number, isOwn = false) {
  if (isStarting) return
  if (chatTurn && !waiting?.offer) return tell($, config.chatBusy)
  isStarting = true
  snag = ''
  endUpdateNews()
  leaving = isOwn && waiting ? { ...waiting } : undefined
  pressedWords = isOwn ? config.startOwn : waiting?.offer ? config.startReady : config.startButton
  startLook = 'loading'
  $.ui.invalidate('ui.render')
  isParty = true
  // A panel left open for days has not heard of a newer version: then the button turns into Update.
  const isOld = !waiting && !!(await server($)) && await checkVersion($).catch(() => false) && !!outdated
  if (!isOld) await (isOwn ? ownLine($, pictureWidthPx) : waiting?.offer ? takeTurn($, waiting) : await server($) ? getInLine($, pictureWidthPx) : startTurn($, pictureWidthPx)).catch((error: unknown) => tell($, 'Could not start: ' + String(error)))
  isStarting = false
  leaving = undefined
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
  if (trouble) tell($, trouble)
  isStarting = false
  startLook = 'rest'
  $.ui.invalidate('ui.render')
}

/** The piece being added, which the next turn waits for. */
let joining: Promise<unknown> = Promise.resolve()

/** Locks the latest version and joins it to the conga line. */
async function submit($: EngineInterface, mine: Turn) {
  if (turn !== mine || !mine.shown) return
  const done = { dir: mine.dir, stripHeight: mine.stripHeight, shown: mine.shown, isJoining: true, isAfterLine: mine.isAfterLine, error: undefined as string | undefined, unsent: mine.ticket ? mine : undefined }
  finished = done
  endTurn($)
  await send($, mine, done)
}

/** The game bar's Try Again, over a drawing the server could not be given. */
async function sendAgain($: EngineInterface) {
  const done = finished
  if (!done?.unsent || done.isJoining) return
  done.isJoining = true
  news = ''
  $.ui.invalidate('ui.render')
  await send($, done.unsent, done)
}

async function send($: EngineInterface, mine: Turn, done: NonNullable<typeof finished>) {
  const adding: Promise<Added> = mine.ticket ? shareOut($, mine) : join($, mine.dir, mine.shown, mine.stripHeight)
  joining = adding
  const added = await adding
  done.isJoining = false
  done.error = undefined
  if (!added.canRetry) done.unsent = undefined
  if (added.isTooLate) { // nothing to do with the drawing any more: back to the start, to play again
    tell($, config.tooLate)
    if (finished === done) {
      finished = undefined
      startWidth = undefined
      await update($, isAtLine, () => false)
    }
  } else if (!added.ok) {
    done.error = added.error
    tell($, 'Could not share: ' + added.error)
  } else if (added.notShown) {
    done.error = added.notShown // their drawing stays up in place of the line
    tell($, config.notShown)
  }
  if (finished === done) { landing = true; isSliding = isCovered = added.ok && !added.notShown }
  if (added.ok && finished === done) await update($, isAtLine, () => true)
  if (added.ok && await read($, pin) === 'none') await update($, pin, () => 'offered' as Pin, { lasts: 'transcript' })
  if (added.ok) $.clock.after(0, () => nameSession($))
  await note($, { lastSubmit: added })
  $.ui.invalidate('ui.render')
}

/** Brings the line up to date during the turn, and cuts the drawing on show to fit its end, so that Share has nothing slow left to do. */
function getReady($: EngineInterface, mine: Turn) {
  const version = mine.shown
  if (mine.ticket) mine.ready = { version, piece: readyPiece($, mine.drawn ?? '', mine.stripHeight, `${mine.dir}/v${version}`, () => turn === mine && mine.shown === version, mine.look) }
}

/** `notShown` is why the line could not be shown with the piece in it, though it was shared. */
type Added = Made & { canRetry?: boolean; isTooLate?: boolean; notShown?: string }

/** Sends the piece, then brings the line up to date with it and everyone else's. */
async function shareOut($: EngineInterface, mine: Turn): Promise<Added> {
  const since = await $.clock.now(), ready = mine.ready, said = await share($, mine.ticket!, mine.drawn ?? '', mine.line!)
  // Out of reach or broken there: the turn is kept, so the drawing can be sent again.
  if (!said.status || said.status >= 500) return { ok: false, canRetry: true, error: said.error ?? 'it was not accepted.' }
  if (said.status === 200 || said.status === 410 || said.status === 404) dropHeld($)
  else letGo($, mine.ticket!, mine.line) // it will never be accepted, so nobody need wait for it
  if (said.status === 410 || said.status === 404) return { ok: false, isTooLate: true, error: config.tooLate }
  if (said.status !== 200) return { ok: false, error: said.error ?? 'it was not accepted.' }
  const early = ready?.version === mine.shown ? await ready.piece : undefined
  const trouble = early && await joinReady($, early) ? undefined : await sync($)
  return { ok: true, notShown: trouble, ms: (await $.clock.now()) - since }
}

/** Opens the pane, bringing the side panel back if the person had closed it. */
async function show($: EngineInterface) {
  // Opening a pane that is already open only renames it, so close it first. The music plays on meanwhile.
  isReopening = true
  try {
    await $.ui.close({ id: PANE }).catch(() => {})
    const opened = await $.ui.open({ id: PANE, title: config.name, backgroundColor: style.ground })
    if (!opened.isPlaced) stopMusic(await $.clock.now())
    return opened
  } finally { isReopening = false }
}
let isReopening = false

/** What /conga does, and the game bar's Start: the panel opens on the turn under way, or on the start screen. */
async function openGame($: EngineInterface) {
  if (!finished?.unsent) finished = undefined // a drawing not shared yet stays
  await update($, isAtLine, () => false)
  startWidth = undefined
  isParty = true // they asked for the game, so the music may start
  warmMusic($) // while the panel opens
  if (!turn && !waiting) await Promise.all([checkComputer($), checkVersion($)]).catch(() => {})
  const opened = await show($)
  if (opened.isPlaced) beat($) // on screen from now, not from its first pulse, or the bar would show Start for a moment
  if (opened.isPlaced) await update($, isPlaying, () => true, { lasts: 'transcript' })
  $.ui.invalidate('ui.render')
  return opened.isPlaced ? undefined : `${config.name} could not open: ${opened.reason}`
}

/** The picture's width on the start screen, while that is what the panel shows. */
let startWidth: number | undefined

/** How wide a picture is in the panel, whatever it shows. */
let paneWidthPx = 0

/** Whether the desktop app has the panel on screen, by its pulse. */
let isUp = false
let beats = 0
function beat($: EngineInterface) {
  const mine = ++beats
  const isBack = !isUp
  if (isBack) { freshDeck(); drawnOnce.clear(); $.ui.invalidate('ui.render') }
  isUp = true
  if (isBack) lookNow()
  if (isPlayingMusic() || isDeckOpen) watchBooth($)
  if ((isParty || !isInRoom) && isSoundOn && !isPlayingMusic()) void startMusic($).then(() => $.ui.invalidate('ui.render'))
  $.clock.after(1600, () => {
    if (mine !== beats) return
    isUp = false
    // The music plays where the game is on screen, and nowhere else. But a page that takes long to draw is no reason to stop it.
    $.clock.after(config.music.goneMs, async () => { const now = await $.clock.now(); if (mine === beats) stopMusic(now) })
    $.clock.after(config.dj.keepMs, () => { if (mine === beats) leaveBooth($) })
    $.ui.invalidate('ui.render')
  })
}
/** When the bar was last on screen, and with it this session. */
let seenAt = 0
let isGuarding = false
const isAway = (now: number) => now - seenAt > config.away.goneMs
/** Whoever is in another session finds a blue dot beside this one once somebody else has drawn in its line. Nothing else is said, and opening the session takes the dot away. */
function guard($: EngineInterface) {
  if (isGuarding) return
  isGuarding = true
  let looks = 0
  const { goneMs, everyMs, each, looks: most } = config.away
  const step = async () => {
    const isGone = isAway(await $.clock.now())
    if (waiting) looks = 0 // in line the dot is kept for their turn, or it would be there already
    else if (isGone && !turn && await hasNewFromOthers($).catch(() => false) && isAway(await $.clock.now())) looks = most, await dot($)
    if (!isGone) looks = 0, void checkPin($).catch(() => {})
    else if (++looks > most) return void (isGuarding = false) // the bar starts this again when they are back
    $.clock.after(isGone ? everyMs[Math.min(everyMs.length - 1, Math.floor(looks / each))]! : goneMs + 1, () => void step())
  }
  $.clock.after(goneMs + 1, () => void step())
}
/** Their turn has come: a dot if they are in another session, also when they leave for one before they press Start. */
async function callBackTo($: EngineInterface, mine: NonNullable<typeof waiting>) {
  if (waiting !== mine) return
  if (isAway(await $.clock.now())) return void dot($)
  $.clock.after(config.away.turnMs, () => void callBackTo($, mine))
}
async function dot($: EngineInterface) {
  const said: any = await $.tool.call({ tool: 'mcp__ccd_sidebar__set_unread', session_id: 'self', unread: true } as any).catch((error: unknown) => ({ deny: String(error) }))
  await note($, { dot: { at: new Date(await $.clock.now()).toString(), isDone: said.deny === undefined && !said.isError, said: JSON.stringify(said).slice(0, 300) } })
}

/** What is in the name field, before it is kept. */
let typedName = ''
let pressName: () => unknown = () => {}
/** Whether they have clicked in the field: then its light words are gone for good. */
let isTyping = false
/** The server would not have the name, and the field says so until they click in it. */
let isRefused = false
/** The name dealt last and how many there have been, and how it is marked in the field. */
let dealt = { name: '', count: 0 }, mark: 'beam' | 'none' | 'picked' = 'beam', isDealt = false
/** Why they could not get in line, under the button until the next press: the bar's news is gone in seconds. */
let snag = ''
const isName = (text: string) => (tidyName(text).match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= config.nameLeast
function typeName($: EngineInterface, text: string) {
  if (isTyping && text === typedName) return
  isTyping = true
  if (isRefused || news === config.nameRefused) news = ''
  isRefused = false
  mark = 'beam'
  typedName = text
  $.ui.invalidate('ui.render')
}

/** A name to start with: Get In Line can be pressed at once. */
function deal() {
  dealt = { name: dealName(), count: dealt.count + 1 }
  typedName = dealt.name
  isTyping = isDealt = true
  isRefused = false
  mark = 'none'
}

/**
 * The game bar's Get In Line, over a finished drawing: the same as the start screen's, without going there first. The drawing stays up
 * until the next turn takes its place, or the start screen says how many are ahead.
 */
async function pressNext($: EngineInterface) {
  if (isStarting || !finished || (finished.unsent && !finished.isJoining)) return
  if (finished.isJoining) await joining // until it is shared, the turn is still theirs
  if (!turn && !waiting && finished && !finished.unsent) await startOnce($, paneWidthPx)
}

/** The game bar's Open: it shows the panel as it stands. */
async function pressOpen($: EngineInterface) {
  const trouble = await openGame($)
  if (trouble) tell($, trouble)
}

let isNamed = !config.sessionTitle
let naming = Promise.resolve()

/**
 * Names the session once per load, so a name the person picks later is left alone. Only after a piece is shared:
 * the app may ask the person about it, which is no way to meet the game.
 */
async function nameSession($: EngineInterface) {
  if (isNamed) return
  isNamed = true
  if (await server($)) await followLine($)
  if (!await read($, title)) await giveTitle($, config.sessionTitle)
}
/** The session is called after the line it shows. In the main line it has the plain name, or none yet, until it has been in another or opened one; from then on it is Main. */
async function followLine($: EngineInterface, isMain = false) {
  if (lineName !== EVERYONE) return giveTitle($, forLine(config.lineSession.title, lineName))
  const had = await read($, title)
  if (isMain || (had && had !== config.sessionTitle)) await giveTitle($, config.lineSession.main)
}
/** /clear and a restart can make the game forget the line and the name it gave, while the sidebar still shows that name. So it is read there, and the line it names is the one they are in. */
async function recall($: EngineInterface) {
  let name: string | undefined = await read($, title)
  if (!name) {
    const said = await $.tool.call({ tool: 'mcp__ccd_session_mgmt__get_session', session_id: 'self' } as any).catch(() => undefined)
    name = /title\\*"\s*:\s*\\*"([^"\\]*)/.exec(JSON.stringify(said) ?? '')?.[1]
  }
  const [front] = config.lineSession.title.split('{number}'), line = name?.startsWith(front!) ? lineFrom(name.slice(front!.length)) : undefined
  if (!line && name !== config.lineSession.main && name !== config.sessionTitle) return // a name of their own
  await update($, title, () => name!, { lasts: 'transcript' })
  if (line && lineName === EVERYONE && !await read($, isIn) && !turn && !waiting && !finished?.unsent) await goTo($, line)
}
/** One after the other, or two quick changes could end the wrong way round. A name it has already is not given again, so one the person picks stays until they change lines. */
const giveTitle = ($: EngineInterface, to: string) => (naming = naming.then(() => rename($, to)).catch(() => {}))
async function rename($: EngineInterface, to: string) {
  if (!config.sessionTitle || await read($, title) === to) return
  isNamed = true
  await update($, title, () => to, { lasts: 'transcript' })
  // The desktop sidebar keeps its own name, which only the app's tool changes. A terminal has no such tool.
  const inApp: any = await $.tool.call({ tool: 'mcp__ccd_session_mgmt__set_session_title', session_id: 'self', title: to } as any)
    .catch((error: unknown) => ({ deny: String(error) }))
  const isDone = inApp.deny === undefined && !inApp.isError
  if (!isDone) await $.command.run({ command: 'rename', args: to }).catch(() => {})
  await note($, { renamed: { isDone, said: JSON.stringify(inApp).slice(0, 400) } })
}


const forLine = (words: string, line: string) => words.replace('{number}', numberOf(line))
/** Whether this app has a way to open sessions at all. */
const opensSessions = ($: EngineInterface) => $.tool.list().then(tools => tools.some(tool => tool.name === 'mcp__ccd_session__start_session')).catch(() => false)
/** Opens a session of its own for a line just made, under this one in the sidebar. False where the app has no such thing or will not have it; then the line opens here. */
async function lineSession($: EngineInterface, line: string) {
  const { title: name, ask, background } = config.lineSession
  const said: any = await $.tool.call({ tool: 'mcp__ccd_session__start_session', initiation: 'user_asked', context: 'fresh', use_worktree: false, title: forLine(name, line), name: `conga-line-${numberOf(line)}`, prompt: forLine(ask, line), background: forLine(background, line) } as any)
    .catch((error: unknown) => ({ deny: String(error) }))
  const isDone = said.deny === undefined && !said.isError
  await $.fs.write(`${await dataDir($)}/line-session.json`, JSON.stringify({ isDone, said }).slice(0, 2000)).catch(() => {}) // a file of its own: the new session writes the other one too
  return isDone
}
/** The first message of such a session, answered by the game. */
const ASKED = new RegExp(config.lineSession.ask.replace('.', '\\.').replace('{number}', '(\\d+)'))
/** The app tells the session that started another one whenever that has done something, and has Claude say something to it. Where it is all about lines made with /conga new, the game answers. Gives the number of the last one. */
function lineNoted(text: string) {
  if (!text.includes('<side-sessions-event>')) return
  const [front] = config.lineSession.title.split('{number}'), titles = [...text.matchAll(/The session "([^"]*)" you started/g)].map(found => found[1]!)
  const numbers = titles.map(title => (title.startsWith(front!) ? /^\d+$/.exec(title.slice(front!.length))?.[0] : undefined))
  return numbers.every(Boolean) ? numbers.at(-1) : undefined
}
/** What the game says, in a session of its own, to whoever types when there is nothing to draw. */
function hushed() {
  const { hush } = config, said = waiting?.offer ? hush.start : waiting?.isQueued ? (waiting.ahead ? hush.queued.replace('{n}', nth(waiting.ahead + 1)) : hush.next) : hush.watching
  return `${said} ${hush.claude}`
}
/** What the game says to a message that is not about a drawing, by the message, and then by its chat turn. */
const replies = new Map<string, string>()
async function openLine($: EngineInterface, number: string) {
  const line = lineFrom(number)!
  await update($, isOurs, () => true, { lasts: 'transcript' })
  await goTo($, line)
  // Such a session starts behind the one on screen, so there is mostly nothing to show the panel on yet. The app keeps it until they come: they have nothing to type.
  if (await openGame($)) {
    isToOpen = true
    await update($, isPlaying, () => true, { lasts: 'transcript' })
  }
  return forLine(config.lineSession.here, line)
}
/** The panel was opened with nobody looking. */
let isToOpen = false
/** They have come to the session: should the app not have shown the panel by itself, it is opened again. */
function openForThem($: EngineInterface) {
  if (!isToOpen) return
  isToOpen = false
  $.clock.after(config.lineSession.comeMs, () => { if (!isUp && !turn && !waiting) void openGame($) })
}

/** Pinned or unpinned in the app's own sidebar: the button is there again, or goes. */
async function checkPin($: EngineInterface) {
  const was = await read($, pin)
  if (was === 'none') return
  const said = await $.tool.call({ tool: 'mcp__ccd_session_mgmt__get_session', session_id: 'self' } as any)
  const isPinned = /"pinned\\*"\s*:\s*(true|false)/.exec(JSON.stringify(said) ?? '')?.[1], now: Pin = isPinned === 'true' ? 'done' : 'offered'
  if (!isPinned || now === was || await read($, pin) !== was) return
  await update($, pin, () => now, { lasts: 'transcript' })
  $.ui.invalidate('ui.render')
}
/** The bar's Pin: this session goes with the pinned ones in the app's sidebar. The button stays until that has worked. */
async function pinSession($: EngineInterface) {
  const said: any = await $.tool.call({ tool: 'mcp__ccd_sidebar__set_pinned', session_id: 'self', pinned: true } as any).catch((error: unknown) => ({ deny: String(error) }))
  const isDone = said.deny === undefined && !said.isError
  if (isDone) {
    await update($, pin, () => 'done' as Pin, { lasts: 'transcript' })
    const placed = await $.ui.place({ id: `pinned-${await $.clock.now()}` }).catch(() => undefined)
    if (!placed?.isPlaced) $.ui.log(signed(config.pinned))
  }
  else tell($, config.pinFailed)
  await note($, { pinned: { isDone, said: JSON.stringify(said).slice(0, 400) } })
  $.ui.invalidate('ui.render')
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
  if (!landing) return
  if (turn) return void (landing = isSliding = isRising = false)
  const moved = await $.ui.scroll({ to: 'end', in: PANE }).catch((error: unknown) => String(error))
  landing = isSliding = isRising = false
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
  if (mine.shown && !mine.isAskingToCancel) {
    tell($, 'Time is up. Your drawing was shared.')
    return submit($, mine)
  }
  const wasDrawn = mine.shown > 0 // they had asked to throw it away, and not yet said they would keep it
  giveUp($)
  tell($, wasDrawn ? 'Time is up. Your drawing was not shared.' : 'Time is up, so this turn is skipped.')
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
    from, stripHeight, key: [from, newest?.mtimeMs, stripHeight, style.ink, page?.mtimeMs].join(' '),
    readyDir: `${await dataDir($)}/ahead/${from?.replace(/\W/g, '-') ?? 'starter'}-${stripHeight}`,
  }
}

/** Makes the bare page of a new line before it is asked for, a moment after the screen is there. */
let warmed: Style | undefined
function warmFirst($: EngineInterface) {
  const look = lineName === EVERYONE ? styles[config.styles.others]! : style // from the main line, Start Your Own Line
  if (warmed === look) return
  warmed = look
  $.clock.after(500, () => { void firstPage($, look).catch(() => {}) })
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
    if (!ready.ok) return tell($, 'Could not start: ' + ready.error)
  }
  open($, { dir, stripHeight, endsAt: (await $.clock.now()) + config.turnMs, shown: 0, tries: 0, waiting: [], alarm: 0 }, config.turnMs)
}

/** Puts a turn that is ready in front of the player. */
function open($: EngineInterface, mine: Turn, ms: number) {
  turn?.stop?.abort()
  turn = mine
  leaveNight() // their page is not to be found under the sound tool
  isRoomNew = false
  live = foggedAt = undefined
  mine.isAfterLine = !!finished
  finished = undefined
  void update($, isAtLine, () => false)
  $.clock.after(100, () => { void $.ui.scroll({ to: 'start', in: PANE }).catch(() => {}) }) // the pane may still be at the conga line's end
  $.clock.after(200, () => suggest($))
  setAlarm($, mine, ms)
  if (mine.ticket) checkIn($, mine)
  getReady($, mine)
  $.ui.invalidate('ui.render')
}

/** What a command answers, with the ball and the game's name in front once, in place of the plugin's name that the app puts there. */
const signed = (text: string) => {
  const words = text.replace(/^conga: /, '')
  return `${config.gameBar.ball} ${words.startsWith(config.gameBar.idle + ' ') ? '' : config.gameBar.idle + ': '}${words}`
}

/** Leaves whatever is going on, and then takes the game off this computer. */
async function uninstall($: EngineInterface, isAll: boolean) {
  if (turn) giveUp($)
  if (finished?.unsent) throwAway($)
  if (waiting) leaveLine($)
  leaveBooth($)
  await $.ui.close({ id: PANE }).catch(() => {}) // so that nothing writes while it goes
  await update($, isPlaying, () => false, { lasts: 'transcript' })
  finished = undefined
  await goTo($, EVERYONE)
  return { text: await uninstallGame($, isAll) }
}

export const register: Register = on => {
  let cell: Cell = config.fallbackCell
  const measured: { width?: number; height?: number } = {}
  let scrolls = 0 // moves the person made that the app told us about
  const pixels = new Map<string, string>()
  let isStill = false // the person asks for less motion

  on('session.start', async ($, e, next) => {
    loadedAt = await $.clock.now()
    const isPlayedHere = !(await isElsewhere($))
    // The size measured last time is right unless the text size was changed since, and then the rulers put it right.
    const kept = await $.store.get('cell').catch(() => undefined) as Cell | undefined
    if (kept?.width && kept?.height && !measured.width) cell = kept
    await noticeUpdate($).catch(() => {})
    if (isPlayedHere && await read($, isPlaying)) await playedVersion($).catch(() => {})
    await findPlace($)
    const was = await read($, isIn)
    if (await server($)) await enter($, typeof was === 'string' && was ? was : lineName)
    if (!isPlayedHere) { // only the command is there, to say so and to uninstall
      await $.command.register({ name: 'conga', description: config.command.desktopOnly.about, immediate: true })
      return next(e)
    }
    if (!turn && !waiting && !finished && await read($, isAtLine)) { // the line is on show again, at its end
      finished = { dir: '', stripHeight: 0, shown: 0, isJoining: false }
      landing = true
    }
    $.ui.invalidate('ui.render')
    await $.command.register({ name: 'conga', description: config.command.about, argumentHint: config.command.hint, immediate: true })
    if (await isWorkingCopy($)) {
      await $.command.register({ name: 'conga-bench', description: 'Time four Claude Conga drawings (uses your plan)' })
      await $.command.register({ name: 'conga-check', description: 'Check that pictures are made and joined as they should be (no Claude)' })
    }
    void sweep($)
    // Proof that the mod loaded, and when: an app restart loads it a few seconds late.
    await note($, { loadedAt: new Date(await $.clock.now()).toString() })
    return next(e)
  })

  // Rows under the app's own as /conga is typed: whole commands for its name, then the word alone after it.
  on('prompt.autocomplete', async ($, e, next) => {
    const { suggestions } = await next(e), before = e.text.slice(0, e.start), token = e.token.toLowerCase()
    const isName = !before && token.length > 2 && '/conga'.startsWith(token), isLook = /^\/conga\s+style\s+$/i.test(before)
    if (isGone || !(isName || isLook || /^\/conga\s+$/i.test(before)) || !(await server($)) || await isElsewhere($)) return { suggestions }
    const looks = Object.values(styles).map(look => [isLook ? look.word : `style ${look.word}`, config.command.style.row.replace('{name}', look.name)])
    const rows = [...(isLook ? [] : Object.entries(config.command.words)), ...looks].filter(([word]) => isName || (word!.startsWith(token) && word !== token))
    return { suggestions: [...suggestions, ...rows.map(([word, description]) => ({ text: isName ? `/conga ${word}` : word!, description: description! }))] }
  })

  on('command.run', { command: 'conga' }, async ($, e) => {
    if (isGone) return { text: 'Claude Conga is uninstalled. Start a new session, and install it again to play.' }
    const words = e.args?.trim().toLowerCase() ?? ''
    if (words === 'uninstall' || words === 'uninstall yes' || isFull(words)) return uninstall($, isFull(words)) // at once: typing the word is the answer
    if (await isElsewhere($)) return { text: config.command.desktopOnly.text }
    void playedVersion($).catch(() => {})
    if (await server($)) await recall($).catch(() => {})
    let said: string | undefined
    if (/^style\b/.test(words) && await server($)) return { text: await changeStyle($, words.slice(5)) }
    if (words === 'line') return { text: `${await server($) ? hereWords() : config.alone}.` }
    if (words === 'pin') { // works, but is in no hint
      await pinSession($)
      return {}
    }
    if (words === 'dj') {
      const trouble = await openGame($)
      if (!trouble) openDeck($)
      return trouble ? { text: trouble } : {}
    }
    if (await server($)) {
      const isNew = words === 'new'
      let to = !words ? lineName : words === 'main' ? EVERYONE : lineFrom(words)
      if (!to && !isNew) return { text: config.command.help }
      const isBusy = turn || finished?.unsent ? { text: `Finish or end your turn in ${lineName === EVERYONE ? 'the main line' : `line ${numberOf(lineName)}`} first.` } : undefined
      if (isBusy && to !== lineName && !(isNew && await opensSessions($))) return isBusy // no number is taken for nothing
      if (isNew) {
        const made = await call($, 'POST', '/rooms', undefined, '')
        if (!made.room) return { text: made.error ?? 'No new line could be made.' }
        to = made.room as string
        if (await lineSession($, to)) {
          await followLine($, true)
          return { text: forLine(config.lineSession.made, to) }
        }
        if (isBusy) return isBusy // with a session of its own there was nothing to leave
        said = `New conga line created at /conga ${numberOf(to)}.`
      }
      if (to !== lineName) leaveLine($)
      await goTo($, to!)
      if (words === 'main') void followLine($, true)
    }
    const trouble = await openGame($) ?? said
    // Nothing to say when it worked: the pane is there to see.
    return trouble ? { text: trouble } : {}
  })

  on('command.run', { command: 'conga-bench' }, async $ => {
    $.clock.after(0, () => bench($))
    return { text: `Timing ${config.bench.length} drawings. A note will show when they are done, in a minute or two.` }
  })

  on('command.run', { command: 'conga-check' }, async $ => ({ text: await check($) }))

  // A drawing prompt enters the chat as usual, so the app shows no "blocked" warning.
  // The game then answers its chat turn itself, below, and no request goes to the chat's model.
  on('prompt.submit', async ($, e, next) => {
    const asked = !turn && !e.command && ASKED.exec(e.text)
    if (asked && lineFrom(asked[1]!) && await server($)) {
      void note($, { lineAsked: { origin: e.origin, isMeta: e.isMeta, text: e.text.slice(0, 300) } })
      replies.set(e.text, await openLine($, asked[1]!))
      sent.push(e.text)
      return next(e)
    }
    const noted = !e.turnId && lineNoted(e.text)
    if (noted) {
      replies.set(e.text, forLine(config.lineSession.ready, lineFrom(noted)!))
      sent.push(e.text)
      return next(e)
    }
    const mine = turn
    const isTyped = ['composer', 'bridge', 'sdk', 'unclassified'].includes(e.origin.kind)
    if (!mine || mine.isDev || !isTyped || e.command || e.isMeta || isForClaude(e.text)) {
      const isTheirs = isTyped && !e.command && !e.isMeta && !mine?.isDev && !!e.text.trim() && !e.text.trimStart().startsWith('<') // not what the app itself sends
      if (!isTheirs || !await read($, isPlaying)) return next(e)
      if (!mine && !e.turnId && !isForClaude(e.text) && await read($, isOurs)) {
        replies.set(e.text, hushed())
        sent.push(e.text)
        return next(e)
      }
      return next(isUp ? { ...e, context: [...(e.context ?? []), config.quiet] } : e)
    }
    if (mine.isTimeUp) return { drop: 'Time is up. Your piece is shared as soon as it is drawn.' }
    // Claude is mid-answer: this would join that answer, so it cannot be the game's.
    if (e.turnId && !gameTurns.has(e.turnId)) return { drop: 'Claude is still replying. Send this again when it has finished.' }
    const images = await readImages($, e.attachments ?? [])
    const text = e.text.trim() || 'Use this image'
    mine.waiting.push({ prompt: text, images })
    sent.push(text)
    void note($, { lastPrompt: { origin: e.origin.kind, attachments: images.length, wasMidTurn: !!e.turnId } })
    $.ui.invalidate('ui.render')
    return next(e.text.trim() ? e : { ...e, text })
  }).catch(($, e, next) => (next.called ? next(e) : { drop: 'Claude Conga could not read that prompt. Try again, or press Skip.' }))

  on('turn.start', ($, e, next) => {
    if (e.agentId === undefined) {
      const mine = sent.filter(text => e.text.includes(text))
      if (mine.length) {
        gameTurns.add(e.turnId)
        for (const text of mine) {
          sent.splice(sent.indexOf(text), 1)
          if (replies.has(text)) replies.set(e.turnId, replies.get(text)!)
          replies.delete(text)
        }
      } else chatTurn = e.turnId
    }
    return next(e)
  })

  // The box takes a suggestion only once the chat turn is over.
  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      chatTurn = undefined
      if (news === config.chatBusy) { news = ''; $.ui.invalidate('ui.render') }
    }
    const answer = await next(e)
    if (turn && e.agentId === undefined) $.clock.after(300, () => suggest($))
    return answer
  })

  // Claude Code's own guess at the next message would be about code, not the drawing.
  on('prompt.suggest', async ($, e, next) => next(turn && !turn.isDev ? { ...e, text: chatBoxWords(turn) } : e))

  on('turn.step', async function* ($, e, next) {
    if (e.agentId !== undefined || !gameTurns.has(e.turnId)) return yield* next(e)
    const reply = replies.get(e.turnId)
    replies.delete(e.turnId)
    const answer = reply ?? await drawWaiting($, next.signal).catch((error: unknown) => 'Claude Conga failed: ' + String(error))
    yield { kind: 'text', index: 0, text: answer }
    yield { kind: 'stop', stopReason: 'end_turn', usage: null }
    return { turnId: e.turnId, index: e.index, answer, toolUses: [], stopReason: 'end_turn', usage: null }
  })

  on('ui.render', { component: 'CommandOutput', props: { command: 'conga' } }, ($, e, next) => {
    if (e.props.isErrored) return next(e)
    const { Text } = $.ui.resolve(e)
    return <Text wrap="wrap">{signed(e.props.text)}</Text>
  })

  on('ui.render', { component: 'Placed' }, async ($, e, next) => {
    const sound = /^sound-(on|off)-/.exec(e.props.id)?.[1] as 'on' | 'off' | undefined
    if (e.props.plugin === $.plugin.name && sound) {
      const { Markdown } = $.ui.resolve(e)
      return <Markdown text={signed(config.command.sound[sound])} />
    }
    if (e.props.plugin === $.plugin.name && e.props.id.startsWith('pinned-')) {
      const { Markdown } = $.ui.resolve(e)
      return <Markdown text={signed(config.pinned)} />
    }
    const [, to, row] = /^invite-(CONGA-\d+)-(tell|link)-/.exec(e.props.id) ?? []
    if (!to || e.props.plugin !== $.plugin.name) return next(e)
    const { Markdown } = $.ui.resolve(e)
    return <Markdown text={inviteWords(row as 'tell' | 'link', to, linkTo(await server($), to))} />
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'desktop') return next(e)
    const mine = turn
    if (!mine && !(await read($, isPlaying))) return next(e)
    const isMaker = await isWorkingCopy($)
    const { Box, Button, Client } = $.ui.resolve(e)
    const inLine = waiting, here = mine ? mine.line : (await server($)) ? lineName : undefined
    const inviting = here && here !== EVERYONE && <Button key="invite" label={config.invite} onPress={() => { void invite($, e.surface, here) }} />
    const isOpen = isUp
    const { Svg } = $.ui.resolve(e) as any
    // With flexGrow the desktop app leaves the row whole. Without, it takes the plain buttons at its end into a row of its own, and then nothing is level.
    const row = { flexDirection: 'row', gap: 'sm', alignItems: 'center', flexGrow: 1 } as const
    // The app's own buttons stick out of the line by this much, above and below, so that the bar keeps its height. So do those with a picture.
    const level = { marginY: -0.4, flexShrink: 0 } as const
    const sounding = isOpen && (
      <Box {...level}><Button key="bar-sound" label={isPlayingMusic() ? 'Sound Off' : 'Sound On'} plain onPress={() => { void switchSound($) }}>
        <Svg source={barSpeaker(isPlayingMusic())} alt="Sound" width={BAR_KEY.w} height={BAR_KEY.h} />
      </Button></Box>
    )
    const pinning = await read($, pin) === 'offered' && (
      <Box {...level}><Button key="pin" label={config.pinButton} plain onPress={() => { void pinSession($) }}><Svg source={barPin()} alt={config.pinButton} width={BAR_KEY.w} height={BAR_KEY.h} /></Button></Box>
    )
    // Share is the one that stands out, once there is something to share.
    const opening = !isOpen && <Button key="open" label={config.gameBar.start} variant={mine?.shown ? undefined : 'primary'} onPress={() => { void pressOpen($) }} />
    // A turn that comes at once is taken for them, so while it starts there is nothing to press but Open.
    if (!mine && inLine && !isStarting) return (
      <Box {...row}>
        <Client key="bar" module="./bar.tsx" flexGrow={1} height={1} props={{ ball: config.gameBar.ball, endsAt: inLine.offer?.startBy ?? (finished && inLine.until) ?? null, pausedMs: null, call: inLine.offer ? config.startCall : calm, isDrawing: false, label: inLine.offer ? yourTurn() : news || (inLine.isElsewhere ? config.elsewhere : isNextUp() ? config.noPeeking : `${drawing(inLine.by)}. ${aheadWords(inLine.ahead)}`) }} />
        {sounding}
        {opening}
        {!inLine.offer && inviting}
        {inLine.offer && finished && isOpen && <Button key="ready" label={config.startReady} variant="primary" onPress={() => { closeDeck($); void startOnce($, paneWidthPx) }} />}
        <Button key="leave" label={inLine.offer ? config.gameBar.skip : config.gameBar.leave} onPress={() => leaveLine($)} />
      </Box>
    )
    if (!mine && finished?.unsent && finished.error) return ( // not while it is sent for the first time: then all is as after any Share
      <Box {...row}>
        <Client key="bar" module="./bar.tsx" flexGrow={1} height={1} props={{ ball: config.gameBar.ball, endsAt: null, pausedMs: null, call: config.startCall, isDrawing: finished.isJoining, label: finished.isJoining ? config.gameBar.sharing : news || config.gameBar.unshared }} />
        {sounding}
        {opening}
        {!finished.isJoining && <Button key="again" label={config.startAgain} variant="primary" onPress={() => { void sendAgain($) }} />}
        {!finished.isJoining && <Button key="discard" label={config.gameBar.leave} onPress={() => throwAway($)} />}
      </Box>
    )
    // Between turns, with the start screen up, there is nothing to press: the button is there. Over a finished drawing there is none, so the bar has it.
    if (!mine && !isStarting && !isOpen) $.clock.after(0, () => { void askVersion($) })
    const isUpdating = isStarting && pressedWords === config.startUpdate, isNewer = outdated && (!isOpen || finished), isSomeone = !isStarting && !news && !isNewer && !updatedTo && !!live?.isTaken
    const isOnStart = !mine && isOpen && !finished && !outdated && !missing, isAsked = isOnStart && hasPlayed && !(await readName($)) // the name field is there
    const isNext = isOpen && !!finished // the line is on show, and Get In Line is in the bar
    const isInvited = isOnStart && !isAsked && !isStarting // only Play is
    if (!mine) return (
      <Box {...row}>
        <Client key="bar" module="./bar.tsx" flexGrow={1} height={1} props={{ ball: config.gameBar.ball, endsAt: (isNext && isSomeone && live?.endsAt) || null, pausedMs: null, call: calm, isDrawing: isStarting || (isSomeone && !isAsked && !isInvited && !isNext), label: isUpdating ? config.startUpdating : isStarting ? config.gameBar.starting : news ? news : isNewer ? config.needsUpdate : isNext ? (here && live?.isTaken ? drawing(live.by) : config.gameBar.idle) : updatedTo ? config.gameBar.updated.replace('{version}', updatedTo) : isAsked ? config.nameSeen : isInvited ? config.playBar : isSomeone ? drawing(live?.by) : config.gameBar.idle }} />
        {sounding}
        {pinning}
        {isDeckOpen && isOnStart && !isStarting && <Button key="play" label={config.playButton} variant="primary" onPress={() => playOn($)} />}
        {!isStarting && inviting}
        {!isStarting && isNewer ? <Button key="open" label={config.startUpdate} variant="primary" onPress={() => { void pressUpdate($) }} />
          : !isStarting && isOpen && finished ? <Button key="next" label={config.startButton} variant="primary" onPress={() => { closeDeck($); void pressNext($) }} />
          : opening}
      </Box>
    )
    return (
      <Box {...row}>
        <Client key="bar" module="./bar.tsx" flexGrow={1} height={1} props={{ ball: config.gameBar.ball,
          endsAt: mine.endsAt,
          pausedMs: mine.pausedMs ?? null,
          call: config.lastCall,
          isAsking: !!mine.isAskingToCancel,
          isDrawing: !!mine.isDrawing && !news && !mine.isDev && !mine.isAskingToCancel,
          label: mine.isAskingToCancel ? 'Throw this drawing away?' : news ? news : mine.isDev ? config.gameBar.dev : mine.isInking ? config.gameBar.inking : mine.isDrawing ? (playerName ? drawing(playerName) : config.gameBar.drawing) : mine.shown ? config.gameBar.drawn : yourTurn(),
        }} />
        {isMaker && !mine.ticket && !mine.isAskingToCancel && <Button key="dev" label={mine.isDev ? 'Back to game' : 'Dev'} onPress={() => toggleDev($, mine)} />}
        {!mine.isAskingToCancel && sounding}
        {opening}
        {!mine.isAskingToCancel && !mine.shown && !mine.marks && inviting /* then Draw or Share takes its place */}
        {!mine.isAskingToCancel && !!mine.marks && !mine.isDrawing && !mine.isTimeUp && isOpen && <Button key="draw" label={config.marker.button} variant="primary" onPress={() => { void pressDraw($, mine) }} />}
        {!mine.isAskingToCancel && mine.shown > 0 && <Button key="submit" label="Share" variant={mine.marks && !mine.isDrawing ? undefined : 'primary'} onPress={() => { void submit($, mine) }} />}
        {mine.isAskingToCancel && <Button key="keep" label="Keep drawing" onPress={() => { mine.isAskingToCancel = false; $.ui.invalidate('ui.render') }} />}
        {mine.isAskingToCancel
          ? <Button key="discard" label="Throw away" onPress={() => giveUp($)} />
          : <Button key="cancel" label={config.gameBar.skip} onPress={() => {
              if (!mine.tries && !mine.marks) return giveUp($)
              mine.isAskingToCancel = true
              $.ui.invalidate('ui.render')
            }} />}
      </Box>
    )
  })

  on('ui.close', { id: PANE }, async ($, e, next) => {
    const closed = await next(e)
    startWidth = undefined
    typedName = snag = ''
    isTyping = isRefused = isDealt = false
    isUp = isLineShown = hasPlayed = isDeckOpen = false
    leaveNight()
    if (!isReopening) stopMusic(await $.clock.now())
    leaveBooth($)
    $.ui.invalidate('ui.render')
    return closed
  })

  on('ui.scroll', { requestId: PANE }, async ($, e, next) => {
    if (e.origin.kind === 'person') {
      scrolls += 1
      if (isDeckOpen) return {} // the sound tool lies over the line and stays put
      if (isSliding || isRising) return {} // while the panel moves by itself it is not moved by hand: what moves would be left behind
    }
    const moved = await next(e)
    // The app scrolls the pane whole, so the parts of the line now in view are loaded once the scrolling stops.
    const mine = ++scrollCount
    $.clock.after(120, async () => {
      if (mine !== scrollCount) return
      if (!turn) $.ui.invalidate('ui.render')
      await note($, { scrolls, lastScroll: { offset: e.offset, by: e.by, bodyRows: e.bodyRows, contentRows: e.contentRows, origin: e.origin.kind } })
    })
    return moved
  })

  on('ui.message', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.element === 'bar') {
      seenAt = await $.clock.now()
      openForThem($)
      if (await server($)) guard($)
    }
    return next(e)
  })

  on('ui.message', { requestId: PANE }, async ($, e, next) => {
    if (e.element === 'pulse') {
      const { isStill: said } = e.data as { isStill: boolean }
      if (said !== isStill) { isStill = said; $.ui.invalidate('ui.render') }
      beat($)
      return next(e)
    }
    if (e.element === 'ball') { openDeck($); return next(e) }
    if (e.element === `marker-${turn?.tries}`) {
      const { n, points } = e.data as { n: number; points: unknown }, mine = turn, marks = mine?.marks ?? []
      if (mine && !mine.isDrawing && isStroke(points) && Number.isInteger(n) && n >= 0 && n <= marks.length && n < 200) {
        mine.marks = [...marks.slice(0, n), points, ...marks.slice(n + 1)]
        $.ui.invalidate('ui.render')
      }
      return next(e)
    }
    if (presses[e.element]) { presses[e.element]!(); return next(e) }
    if (e.element === 'slide') { void land($); return next(e) }
    if (e.element === 'name') {
      const { name, isSent, isPicked } = e.data as { name: string; isSent?: boolean; isPicked?: boolean }
      typeName($, name)
      if (isPicked !== undefined) { mark = isPicked ? 'picked' : 'beam'; $.ui.invalidate('ui.render') }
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
    if (e.surface !== 'desktop') {
      const { Text } = $.ui.resolve(e)
      return <Text>{config.command.desktopOnly.text}</Text>
    }
    const { Box, Text, Button, Image, Client } = $.ui.resolve(e)
    isLineShown = false

    const frame = tileBox(e.props.bodyColumns, cell)
    paneWidthPx = (frame.rows * cell.height * 16) / 9
    const width = Math.round(e.props.bodyColumns * cell.width), height = Math.round(e.props.scroll.bodyRows * cell.height)
    if (turn) {
      const mine = turn, above = await hazeOf($, e, mine, frame), look = mine.look ?? style
      if (isInRoom) leaveNight()
      const blur = above && await roomBlur($, e, above.shown, cell, look, mine.isAfterLine)
      // While Claude sketches: the bare strip, with the pencil lines so far laid over it.
      const sketch = mine.isDrawing ? mine.sketch : undefined
      const png = (await $.fs.read(`${mine.dir}/v${sketch ? 0 : mine.shown}-small.png`, { as: 'bytes' })).base64
      const live = sketch && (() => {
        const { Svg } = $.ui.resolve(e)
        const height = Math.round(frame.rows * cell.height), width = Math.round((height * 16) / 9)
        return (
          <Box key="sketch" position="absolute" top={0} left={0} width={frame.columns} height={frame.rows} justifyContent="center">
            <Svg source={pencil(readSketch(sketch.text, false), { width, height, strip: mine.stripHeight, paper: look.ground, ...look.pencil, lights: look.lights })} alt="Claude's sketch so far" width={width} height={height} />
          </Box>
        )
      })()
      const hint = !mine.isDrawing && !mine.shown && !mine.marks && (mine.isFirst || !(await drawnIn($)).includes(mine.line ?? 'alone')) && (() => {
        const { Svg } = $.ui.resolve(e)
        const words = mine.isFirst ? config.firstHere : config.firstTime
        const top = mine.isFirst ? 0 : Math.ceil((frame.rows * mine.stripHeight) / 1080), space = (frame.rows - top) * cell.height
        const width = Math.round(Math.min(e.props.bodyColumns * cell.width, (space * 600) / 290) * 0.75)
        return (
          <Box key="hint" position="absolute" top={mine.isFirst ? Math.max(0, Math.floor((frame.rows - (width * 290) / 600 / cell.height) / 2)) : top} left={0} width="100%" justifyContent="center">
            <Svg source={handNote(words, width, look.note, !mine.isFirst)} alt={words.join(' ')} width={width} height={Math.round((width * 290) / 600)} />
          </Box>
        )
      })()
      // The marker, on the bare page and over each drawing until it is shared. Once Claude draws, the marks pale under its pencil, and the finished drawing takes their place.
      const isOpenPage = !mine.isTimeUp, sheetWide = (frame.rows * cell.height * 16) / 9 / cell.width /* the canvas, without the spare columns at its sides */, spot = { position: 'absolute', top: 0, width: frame.columns, height: frame.rows } as const
      const marked = isOpenPage && !!mine.marks && (() => {
        const { Svg } = $.ui.resolve(e), height = Math.round(frame.rows * cell.height), width = Math.round((height * 16) / 9), opacity = mine.isDrawing ? Math.max(0.12, Math.round((0.6 - (sketch?.lines ?? 0) * 0.02) * 100) / 100) : 1
        return <Box key="marks" {...spot} left={0} justifyContent="center"><Svg source={marksPicture(mine.marks!, { width, height, thick: config.marker.thick, colour: look.marker, opacity })} alt="Your marks" width={width} height={height} /></Box>
      })()
      const marking = isOpenPage && !mine.isDrawing && !mine.isDev && <Box key="marking" {...spot} left={frame.left + (frame.columns - sheetWide) / 2} width={sheetWide}>
        <Client key={`marker-${mine.tries}` /* a new one for each round, as it counts its strokes */} module="./marker.tsx" width="100%" height="100%" props={{ columns: sheetWide, rows: frame.rows, ...config.full, strip: mine.isFirst ? 0 : mine.stripHeight, thick: config.marker.thick, colour: look.marker, held: (mine.marks ?? []).map(p => p.length) }} />
      </Box>
      return (
        <Box flexDirection="column" width="100%" height={Math.max(e.props.scroll.bodyRows, (above?.shown ?? 0) + frame.rows)} overflow="hidden" backgroundColor={blur && !look.isPaper ? config.startScreen.background : look.ground}>
          {measure($, e)}
          {blur}
          {above && <Box key="above" width="100%" height={above.shown} flexShrink={0} overflow="hidden">{hazed($, e, above, above.shown - above.whole, frame, cell, mine.isAfterLine)}</Box>}
          <Box key="page" width="100%" height={frame.rows} flexShrink={0} overflow="hidden" backgroundColor={look.ground}>
            <Box position="absolute" top={0} left={frame.left} width={frame.columns} height={frame.rows}>
              <Image source={{ png }} columns={frame.columns} rows={frame.rows} alt="Your piece so far" />
              {marked}
              {live}
            </Box>
            {hint}
            {marking}
          </Box>
          <Box key="page-end" width="100%" height={e.props.scroll.bodyRows} flexShrink={0} overflow="hidden" backgroundColor={look.ground}>{await bare($, e, e.props.scroll.bodyRows, cell, look)}</Box>
          {await deckOver($, e, cell, isStill, e.props.scroll.offset)}
        </Box>
      )
    }

    const pictureWidthPx = (frame.rows * cell.height * 16) / 9
    // Until the piece is joined, or if it could not be, it is shown by itself.
    if (finished && (finished.isJoining || finished.error)) {
      if (isInRoom) leaveNight()
      const above = await hazeOf($, e, finished, frame)
      const png = (await $.fs.read(`${finished.dir}/v${finished.shown}-small.png`, { as: 'bytes' })).base64
      return (
        <Box flexDirection="column" width="100%" height={Math.max(e.props.scroll.bodyRows, (above?.shown ?? 0) + frame.rows)} overflow="hidden" backgroundColor={style.ground}>
          {measure($, e)}
          {above && await roomBlur($, e, above.shown, cell, style, finished.isAfterLine)}
          {above && <Box key="above" width="100%" height={above.shown} flexShrink={0} overflow="hidden">{hazed($, e, above, above.shown - above.whole, frame, cell, finished.isAfterLine)}</Box>}
          <Box key="page" width="100%" height={frame.rows} flexShrink={0} overflow="hidden">
            <Box position="absolute" top={0} left={frame.left} width={frame.columns} height={frame.rows}>
              <Image source={{ png }} columns={frame.columns} rows={frame.rows} alt="Your finished piece" />
            </Box>
          </Box>
          <Box key="page-end" width="100%" height={e.props.scroll.bodyRows} flexShrink={0} overflow="hidden" backgroundColor={style.ground}>{await bare($, e, e.props.scroll.bodyRows, cell, style)}</Box>
          {await deckOver($, e, cell, isStill, e.props.scroll.offset)}
        </Box>
      )
    }
    if (!finished) {
      const isShared = !!(await server($))
      if (startWidth === undefined) $.clock.after(50, () => $.ui.invalidate('ui.render')) // the bar's button changes with the panel
      startWidth = pictureWidthPx
      if (!isStarting && !isShared) askAhead($, pictureWidthPx)
      if (isShared && !waiting?.offer && (waiting || lineName !== EVERYONE)) warmFirst($) // Start Your Own Line, or Play in a line that may be empty
      const rows = Math.max(3, e.props.scroll.bodyRows)
      const isOld = !!outdated && !waiting && (!isStarting || pressedWords === config.startUpdate)
      const isStuck = !!missing && !waiting && !isStarting
      const words = isStuck ? config.startAgain : isOld ? (isStarting ? config.startUpdating : config.startUpdate) : startLook === 'loading' ? config.startLoading : isStarting ? pressedWords : waiting?.offer ? config.startReady : config.startButton
      const inLine = waiting && !waiting.offer && !isStarting ? (waiting.isElsewhere ? config.elsewhere : aheadWords(waiting.ahead)) : '' // then the only thing to press is a line of their own
      const own = leaving ? config.startLoading : config.startOwn, pressOwn = () => { if (!isStarting && waiting && !waiting.offer) void startOnce($, pictureWidthPx, true) }
      const under = isStuck ? missing : waiting || isStarting ? '' : snag
      const tag = isShared && lineName !== EVERYONE && !under ? `Line ${numberOf(lineName)}` : '' // the line everyone is in needs none
      // Asked for once: with a name kept, the field never shows again.
      const isNameless = !isStuck && !isOld && !(await readName($)) && !waiting && !isStarting
      if (isNameless && !isDealt && !isTyping && !isRefused) deal() // once: after a refusal the field asks for one of their own
      const inField = isTyping ? typedName : isRefused ? config.nameNo : config.nameField, isNaming = isNameless && !isName(typedName) // the button is grey until there is a name
      const press = async () => {
        if (isStarting) return
        if (isStuck) { await checkComputer($); return $.ui.invalidate('ui.render') }
        if (isOld) return void pressUpdate($)
        if (!playerName && !waiting) {
          if (!hasPlayed) { hasPlayed = isParty = true; void startMusic($).then(() => $.ui.invalidate('ui.render')); return $.ui.invalidate('ui.render') }
          if (!isName(typedName)) return
          await keepName($, typedName)
        }
        if (!waiting || waiting.offer) void startOnce($, pictureWidthPx)
      }
      pressName = press
      // Never waited for: the app puts a spinner of its own on a button until its press has ended, and a new copy cannot load before that.
      const pressNow = () => { void press() }
      const { Svg } = $.ui.resolve(e), place = nightLayout(width, height), up = (px: number) => Math.round((px / cell.height) * 10) / 10
      const step: Step = leaving || waiting?.isQueued ? 2 : hasPlayed && !isStuck && !isOld ? 1 : 0
      isInRoom = true
      if (waiting?.offer && offered !== waiting.offer) isDeckOpen = false // it is their turn: Start is under the tool
      offered = waiting?.offer
      if (step === 0) warmMusic($)
      const { from } = toStep($, step, isStill), beat = isStill || isDeckOpen ? undefined : pulse(await $.clock.now()), first = words === config.startButton ? config.playButton : words
      if (step < 2) delete layers['flecks-2']
      const drawnLayers = await nightLayers($, e, step, ['beams', ...(beat ? ['glow'] as const : []), 'flecks', ...(step === 2 ? ['flecks-2'] as const : []), 'ball', ...(step < 2 || from !== undefined ? ['name-1', 'name-2'] as const : [])], width, height, isStill, beat)
      const pill = tag ? clubTag(tag, 66 * place.u) : undefined, tick = `${width} ${height} ${beat?.beat}`, sway = (source: string) => (beat ? swaying(source, beat) : source), line = (key: string, px: number, inside: unknown) => <Box key={key} width="100%" height={up(px)} flexShrink={0} justifyContent="center">{inside as any}</Box>
      // The name, its headline and Get In Line dissolve into view, and there they stay: once pressed, the button says Loading until it is their turn, or until a queue takes them to the lobby.
      const who = (isGone = false) => {
        const { field, head, who: at } = place, text = isNameless ? inField : playerName, isWaiting = isGone || isStarting || (!!waiting && !waiting.offer)
        const says = isWaiting ? config.startLoading : waiting?.offer ? config.startReady : config.startButton, isOff = isNameless && isNaming
        const shown = (source: string) => isGone ? fading(source, 'out') : from !== undefined && isNameless && (!isTyping || typedName === dealt.name) ? fading(source, 'in') : source // whoever types already has seen enough of that
        // Grey, ready or loading, it is one and the same button, or it would jump as it changes: a press that has nothing to do does nothing.
        const button = <Svg source={once(`start ${isGone}`, `${says} ${isOff} ${isWaiting} ${tick}`, () => shown(sway(clubButton(says, field.width, field.height, isOff ? 'off' : isWaiting ? 'loading' : 'rest', config.startScreen.button, place.pen))))} alt={says} width={field.width} height={field.height} />
        return (
          <Box key={isGone ? 'who-gone' : 'who'} position="absolute" top={up(at.top)} left={0} width="100%" flexDirection="column">
            {line('head', head.height, <Svg source={once(`head ${isGone}`, tick, () => shown(clubHead(config.nameHead, head.width, head.height)))} alt={config.nameHead} width={head.width} height={head.height} />)}
            {line('field', field.height + at.gap, (
              <Box key="name-box" width={Math.round((field.width / cell.width) * 10) / 10} height={up(field.height)} flexShrink={0}>
                <Box position="absolute" top={0} left={0}>
                  <Svg source={once(`field ${isGone}`, `${text} ${isNameless} ${isTyping} ${isRefused} ${mark} ${tick}`, () => shown(sway(clubField(text, isNameless && !isTyping, field.width, field.height, place.pen, isNameless && isRefused, isNameless ? mark : 'none'))))} alt={text || ' '} width={field.width} height={field.height} />
                </Box>
                {isNameless && (
                  <Box position="absolute" top={0} left={0} width="100%" height="100%">
                    <Client key="name" module="./field.tsx" width="100%" height="100%" props={{ dealt, fit: NAME_FIT }} />
                  </Box>
                )}
              </Box>
            ))}
            {line('line', field.height + at.gap, ownButton($, e, cell, 'start', says, button, field.width, field.height, isGone ? undefined : pressNow, !isOff && !isWaiting))}
            {under && line('under', 24 * place.u, <Text color={config.startScreen.ink}>{under}</Text>)}
            {pill && !isGone && line('tag', pill.height, <Svg source={pill.source} alt={tag} width={pill.width} height={pill.height} />)}
          </Box>
        )
      }
      const { play } = place
      // The lobby says where they are in line, who is drawing and for how long yet. It comes into view once, and is then left alone until it says something else.
      const queued = step === 2 ? leaving ?? waiting : undefined, { lobby } = config, isOwnShown = !!queued && !queued.offer && (!isStarting || !!leaving)
      const big = !queued ? [] : queued.offer || (isStarting && !leaving) ? lobby.turn : queued.isElsewhere ? lobby.elsewhere : aheadLines(queued.ahead)
      const isMine = !!queued && (!!queued.offer || (isStarting && !leaving)), small = isMine ? playerName : '', by = queued && !isMine && !queued.isElsewhere ? nameOf(queued.by) : ''
      const now = await $.clock.now(), { card } = place
      const drawer = by ? once('card', `${by} ${queued!.until} ${width} ${height}`, () => (source => from === undefined ? source : fading(source, 'in', config.goMs * 0.6))(clubCard(by, lobby.drawing, queued!.until === undefined ? undefined : queued!.until - now, card.most, card.height))) : ''
      const drawerWide = Number(/width=.(\d+)/.exec(drawer)?.[1] ?? 0)
      return (
        <Box width="100%" height={rows} overflow="hidden" backgroundColor={config.startScreen.background}>
          {measure($, e)}
          {drawnLayers}
          {from === 0 && step > 0 && (() => { // Play dissolves where it is, or Loading, when the press on it found a queue
            const said = step === 1 ? config.playButton : config.startLoading
            return (
              <Box key="play-gone" position="absolute" top={up(play.top)} left={0} width="100%" flexDirection="column" alignItems="center">
                  <Svg source={fading(clubButton(said, play.width, play.height, step === 1 ? 'rest' : 'loading', config.startScreen.button, place.pen), 'out')} alt=" " width={play.width} height={play.height} />
              </Box>
            )
          })()}
          {from === 1 && step === 2 && who(true)}
          {!!big.length && (
            <Box key="place" position="absolute" top={up(place.line.top)} left={0}>
              <Svg source={once('place', `${big.join(' ')} ${small} ${width} ${height}`, () => fading(clubPlace(big, small, place.line.width, place.line.height), 'in', from === undefined ? 0 : config.goMs * 0.6))} alt={[...big, small].join(' ').trim()} width={place.line.width} height={place.line.height} />
            </Box>
          )}
          {by && (
            <Box key="card" position="absolute" top={up(card.top)} left={0} width="100%" justifyContent="center">
              <Svg source={drawer} alt={drawing(queued!.by)} width={drawerWide} height={card.height} />
            </Box>
          )}
          {step === 1 && who()}
          {isOwnShown && seen?.isThere && ( // only once all else is in its place, and then it fades in
            <Box key="own-box" position="absolute" top={(height - EDGE - (toolLayout(width, height).play.h + place.own.height) / 2) / cell.height /* level with the sound button */} left={0} width="100%" flexDirection="column" alignItems="center">
              {ownButton($, e, cell, 'own', own, <Svg source={once('own', `${own} ${tick}`, () => (source => { const isIn = isStill || seen!.isOwnIn; seen!.isOwnIn = true; return isIn ? source : fading(source, 'in') })(sway(clubButton(own, place.own.width, place.own.height, leaving ? 'loading' : 'rest', config.startScreen.button, place.pen))))} alt={own} width={place.own.width} height={place.own.height} />, place.own.width, place.own.height, pressOwn, !leaving)}
            </Box>
          )}
          {isOwnShown && pill && <Box key="own-tag" position="absolute" top={up(play.top)} left={0} width="100%" justifyContent="center"><Svg source={once('own-tag', `${tag} ${width} ${height}`, () => (from === undefined ? pill.source : fading(pill.source, 'in', config.goMs * 0.6)))} alt={tag} width={pill.width} height={pill.height} /></Box>}
          {(step === 0 || isMine) && ( // in the lobby Start turns into Loading where it is, as on the first screen, and stays until the page is there
            <Box key="play" position="absolute" top={up(play.top)} left={0} width="100%" flexDirection="column" alignItems="center">
              {ownButton($, e, cell, 'start', first, <Svg source={once('play', `${first} ${startLook} ${tick}`, () => sway(clubButton(first, play.width, play.height, startLook, config.startScreen.button, place.pen)))} alt={first} width={play.width} height={play.height} />, play.width, play.height, pressNow, startLook === 'rest')}
              {under && <Box key="under" height={up(30 * place.u)} flexShrink={0} alignItems="flex-end"><Text color={config.startScreen.ink}>{under}</Text></Box>}
              {pill && line('tag', pill.height + 24 * place.u, <Box alignItems="flex-end"><Svg source={pill.source} alt={tag} width={pill.width} height={pill.height} /></Box>)}
            </Box>
          )}
          {await corner($, e, cell, width, height, place.ball(step))}
          {isDeckOpen && await deck($, e, cell, isStill, () => closeDeck($), words => tell($, words))}
        </Box>
      )
    }

    if (isInRoom) leaveNight()
    // The whole conga line, after a piece is shared. A tile is cut again when a piece joins it, hence the time in its id.
    const data = await lineDir($)
    const tiles: Tile[] = (await $.fs.list(`${data}/tiles`).catch(() => []))
      .filter(f => f.name.endsWith('-small.png'))
      .map(f => ({ id: `${f.name}@${f.mtimeMs}`, file: f.name, bytes: f.size }))
      .sort((a, b) => (a.id < b.id ? -1 : 1))
    const state = await $.fs.read(`${data}/line.json`).then(text => JSON.parse(text) as { pieces: unknown[]; height: number; cut?: number }).catch(() => undefined)
    // The last tile is rarely full; show only the part that holds drawing.
    const lastPart = state ? (state.height - (tiles.length - 1) * config.full.height) / config.full.height : 1
    const rowsOf = (i: number) => (i === tiles.length - 1 ? Math.max(1, Math.ceil(frame.rows * lastPart)) : frame.rows)

    const { offset, bodyRows } = e.props.scroll
    const drawn = tiles.reduce((sum, _, i) => sum + rowsOf(i), 0)
    // Someone else's drawing under way: a page in pencil whose top lies over the strip it carries on from.
    const under = state && live?.sketch && live.stripHeight
      ? { items: readSketch(live.sketch), ink: inked?.sketch === live.sketch ? inked.ink : undefined, strip: live.stripHeight, top: Math.round(((state.height - cutOf(live.sketch) - live.stripHeight) / config.full.height) * frame.rows * 10) / 10 } : undefined
    // For whoever draws next it is in fog. The line may be a moment behind the queue: only the page of whoever they wait for is.
    if (!isNextUp() || !live || live.isBehind) foggedAt = undefined
    else if (foggedAt === undefined && (live.by || undefined) === waiting!.by) {
      foggedAt = under && !isStill ? await $.clock.now() : -Infinity
      if (foggedAt > 0) $.clock.after(config.fogMs, () => $.ui.invalidate('ui.render'))
    }
    const isRolling = foggedAt !== undefined && (await $.clock.now()) < foggedAt + config.fogMs
    // From the moment someone has the turn there is a page for them, blank until Claude begins.
    const pageTop = under?.top ?? (live?.isTaken && !live.isBehind && state ? ((state.height - (state.cut ?? 0) - stripFor(pictureWidthPx)) / config.full.height) * frame.rows : undefined)
    const total = pageTop === undefined ? drawn : Math.max(drawn, Math.ceil(pageTop + frame.rows))
    const lowest = Math.max(0, total - bodyRows)
    const from = landing ? lowest : offset
    isLineShown = true
    isAtEnd = from >= lowest - 1
    $.clock.after(0, () => { void watch($) })
    // Their own drawing was at the top of the panel; the line's end is at the bottom. It slides there with the rest of the line behind it, as a cover over
    // the line itself, which moves to its end once the two look the same.
    const newest = state ? (state.height / config.full.height - 1) * frame.rows : 0 // where their drawing begins
    const way = newest - Math.max(0, drawn - bodyRows)
    const slide = landing && isSliding && pageTop === undefined && !isStill && way > 0 ? way : 0
    // Or up, to make room for the page of whoever has just begun.
    const rise = !slide && landing && isRising && total > drawn && !isStill ? lowest - Math.max(0, drawn - bodyRows) : 0, moves = slide || rise, base = slide ? newest : lowest
    const above = slide && finished ? await hazeOf($, e, finished, frame) : undefined // what was over their page clears as it goes
    if (landing) {
      // Held until the view is there, so a redraw meanwhile does not show the top.
      if (!isLanding) {
        isLanding = true
        isPageIn = !rise
        if (rise) $.clock.after(config.coverMs, () => { isPageIn = true; $.ui.invalidate('ui.render') })
        if (slide) $.clock.after(config.coverMs, () => { isCovered = false; $.ui.invalidate('ui.render') })
        $.clock.after(moves ? config.slideWaitMs + config.slideMs + 600 : 100, () => land($)) // the slide says itself when it is over; this is should it not
      }
    }
    const kept = slide && isCovered && finished ? { ...finished, png: (await $.fs.read(`${finished.dir}/v${finished.shown}-small.png`, { as: 'bytes' })).base64 } : undefined
    const load = tilesToLoad(tiles, (from + bodyRows / 2) / frame.rows, config.imageBudgetBytes / (moves ? 2 : 1) - (under?.ink?.length ?? 0) * 0.75)
    for (const id of pixels.keys()) if (!load.has(id)) pixels.delete(id)
    await Promise.all(tiles.filter(t => load.has(t.id) && !pixels.has(t.id)).map(async t => {
      pixels.set(t.id, (await $.fs.read(`${data}/tiles/${t.file}`, { as: 'bytes' })).base64)
    }))
    void note($, {
      seat: { surface: e.surface, bodyColumns: e.props.bodyColumns, viewport: e.viewport, scroll: e.props.scroll, box: frame, cell },
      loaded: [...load],
    })

    // Under the last piece: paper as far as the panel goes, and on it who is drawing, until there is a sketch to see.
    const endAt = state ? Math.min(drawn, (state.height / config.full.height) * frame.rows) : drawn // the last row may be part drawing, part bare
    const spare = tiles.length ? Math.max(total, bodyRows) - endAt : 0, noteTall = 150, sheet = await bare($, e, spare, cell, style), { Svg: Picture } = $.ui.resolve(e) as any, now = await $.clock.now()
    const isTheirs = pageTop !== undefined && !!finished && !!waiting?.offer
    // Who is drawing: until there is something to see, or over the fog for as long as it lasts. Not while the page is on its way: it is said once that is there.
    const isSaid = pageTop !== undefined && spare > 0 && !isTheirs && !moves && (!under || foggedAt !== undefined)
    if (!isSaid && !moves) noted = undefined
    const middle = total - Math.min(bodyRows, total - endAt) / 2, halo = under && style.ground // of what can be seen of the page
    const said = isSaid && (
      <Box key="who-draws" position="absolute" top={Math.max(endAt + 1, middle - noteTall / cell.height / 2)} left={0} width="100%" justifyContent="center">
        <Picture source={once('who-draws', `${live!.by} ${live!.endsAt} ${width} ${style.word} ${halo}`, () => {
          const source = drawingNote(drawing(live!.by), live!.endsAt === undefined ? undefined : live!.endsAt - now, Math.round(width * 0.9), noteTall, style.note, halo), isNew = noted !== nameOf(live!.by)
          noted = nameOf(live!.by)
          return isNew ? fading(source, 'in') : source
        })} alt={drawing(live!.by)} width={Math.round(width * 0.9)} height={noteTall} />
      </Box>
    )
    // Their turn: what to do, in its place.
    const cueWide = Math.min(520, width * 0.8), cueTall = Math.round((cueWide * 290) / 600)
    const cue = isTheirs && (
      <Box key="start-note" position="absolute" top={Math.max(pageTop!, middle - cueTall / cell.height / 2)} left={0} width="100%" justifyContent="center">
        <Picture source={once('start-note', `${cueWide} ${style.word}`, () => fading(handNote(config.startNote, cueWide, style.note, false, style.ground), 'in'))} alt={config.startNote.join(' ')} width={cueWide} height={cueTall} />
      </Box>
    )
    return (
      <Box flexDirection="column" width="100%" minHeight={e.props.scroll.bodyRows} backgroundColor={style.ground}>
        {measure($, e)}
        {tiles.map((tile, i) => (
          <Box key={`tile-${i}`} width="100%" height={rowsOf(i)} flexShrink={0} overflow="hidden" backgroundColor={style.ground}>
            {pixels.has(tile.id) && (
              <Box position="absolute" top={0} left={frame.left} width={frame.columns} height={frame.rows}>
                <Image source={{ png: pixels.get(tile.id)! }} columns={frame.columns} rows={frame.rows} alt={`Part ${i + 1} of the conga line`} />
              </Box>
            )}
          </Box>
        ))}
        {total > drawn && <Box key="room-below" width="100%" height={total - drawn} flexShrink={0} />}
        {spare > 0 && <Box key="below" position="absolute" top={endAt} left={0} width="100%" height={spare} overflow="hidden">{sheet}</Box>}
        {under && (foggedAt === undefined || isRolling) && pencilled($, e, under, frame, cell)}
        {under && foggedAt !== undefined && fogged($, e, under, isRolling ? foggedAt : undefined, frame, cell)}
        {said}
        {cue}
        {!!moves && (
          <Box key="cover" position="absolute" top={slide ? 0 : offset} left={0} width="100%" height={bodyRows} overflow="hidden" flexDirection="column" backgroundColor={slide ? style.ground : undefined /* its pictures take a moment to unpack: until then the line shows through, or the page would flash */}>
            <Client key="slide" module="./slide.tsx" props={{ from: slide ? above?.shown ?? 0 : rise, rows: slide, ms: config.slideMs, waitMs: config.slideWaitMs }} />
            <Box width="100%" height={slide ? drawn - newest : bodyRows} flexShrink={0}>
              {tiles.map((tile, i) => pixels.has(tile.id) && (
                <Box key={`slide-${i}`} position="absolute" top={i * frame.rows - base} left={0} width="100%" height={rowsOf(i)} overflow="hidden">
                  <Box position="absolute" top={0} left={frame.left} width={frame.columns} height={frame.rows}>
                    <Image source={{ png: pixels.get(tile.id)! }} columns={frame.columns} rows={frame.rows} alt=" " />
                  </Box>
                </Box>
              ))}
              {spare > 0 && isPageIn && <Box key="slide-below" position="absolute" top={endAt - base} left={0} width="100%" height={spare} overflow="hidden" backgroundColor={style.ground}>{sheet}</Box>}
              {above && await clears($, e, above, frame, cell)}
            </Box>
          </Box>
        )}
        {/* The same elements as on the screen before, so the app keeps them as they are instead of making them anew. */}
        {kept && above && await roomBlur($, e, above.shown, cell, style, kept.isAfterLine)}
        {kept && above && <Box key="above" position="absolute" top={0} left={0} width="100%" height={above.shown} flexShrink={0} overflow="hidden">{hazed($, e, above, above.shown - above.whole, frame, cell, kept.isAfterLine)}</Box>}
        {kept && (
          <Box key="page" position="absolute" top={above?.shown ?? 0} left={0} width="100%" height={frame.rows} flexShrink={0} overflow="hidden">
            <Box position="absolute" top={0} left={frame.left} width={frame.columns} height={frame.rows}>
              <Image source={{ png: kept.png }} columns={frame.columns} rows={frame.rows} alt="Your finished piece" />
            </Box>
          </Box>
        )}
        {!tiles.length && <Text color={style.note}>Nothing drawn yet.</Text>}
        {await deckOver($, e, cell, isStill, from)}
      </Box>
    )
  })
}
