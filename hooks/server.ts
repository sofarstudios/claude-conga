// Playing with other people: the calls to the server, and this computer's copy of the line being played on.
import type { EngineInterface } from 'claude-code'
import { fitName } from './club'
import { config } from '../config'
import { clear, dataDir, isWorkingCopy, lineDir, setLine } from './files'
import { add, addReady, bookOf, prepare, type Book, type Ready } from './picture'
import { readSketch } from './sketch'
import { forgetSound } from './player'
import { lookOf, setStyle, style, styleOf, wordFor, type Style } from './style'

/** The line everyone is in until they go to another. */
export const EVERYONE = 'CONGA-0'
/** The line they are in, by its full name. The server's own word for a line is `rooms`, in its addresses, and so is the folder's: games already out there use both. */
export let lineName = EVERYONE

let address: Promise<string> | undefined
/** Where the server is; empty when there is none, and then the game is played alone. A working copy can name its own in `data/server.txt`, or say `none`. */
export function server($: EngineInterface): Promise<string> {
  return (address ??= (async () => {
    const own = await isWorkingCopy($) ? await $.fs.read(`${$.plugin.root}/data/server.txt`).catch(() => '') : ''
    return (own.trim() ? /^https?:\/\/\S+/.exec(own)?.[0] ?? '' : config.server).replace(/\/$/, '')
  })())
}

/** What this computer keeps for the server is filed under this, whatever address it is reached at. */
export async function filedAs($: EngineInterface) {
  const at = await server($)
  return at === config.server ? config.serverFiledAs : at
}

/** Goes to a line. Each keeps its pictures apart from the others, and from what was drawn alone. */
export async function enter($: EngineInterface, name: string) {
  lineName = name
  isFresh = true
  if (await filedAs($)) await wear($, styleOf(name))
}
/** Until the server has said what look the line has that they have just come to. */
let isFresh = true

/** Shows the line they are in with this look, from the folder that is kept in it. */
export async function wear($: EngineInterface, look: Style) {
  const dir = await folderOf($, lineName, look)
  setStyle(look)
  setLine(dir)
}
async function folderOf($: EngineInterface, name: string, look: Style) {
  const at = await filedAs($)
  return `${await dataDir($)}/rooms/${at.replace(/^\w+:\/\//, '').replace(/[^\w.-]/g, '-')}/${name}${look.folder}`
}

/** What the panel has up. `isShown`: something in the line's look, which then changes all at once. `isBusy`: a drawing under way or on its way into the line, which keeps the look it began in. `onWorn`: it has changed. */
let screen = { isShown: () => false, isBusy: () => false, onWorn: () => {} }
export function setScreen(to: typeof screen) { screen = to }
let isRemaking = false
/** Someone has changed the line's look while it is on show: all that is on show is inked in the new one out of sight, and only then does everything change, at once. Cut short or in the way of a drawing, it is taken up again the next time the line is asked after. */
async function remake($: EngineInterface, where: string, to: Style, edits: number) {
  if (isRemaking || screen.isBusy()) return
  isRemaking = true
  try {
    const from = style, dir = await folderOf($, where, to), sizeOf = (b: Book) => (b.before ?? 0) + b.pieces.length
    const isStillSo = () => lineName === where && style === from && !screen.isBusy()
    const upTo = sizeOf(await bookOf($, await lineDir($))) // no further: they may not be meant to see what comes after
    const trouble = await fill($, dir, where, upTo, edits, isStillSo, () => {})
    if (trouble || !isStillSo() || sizeOf(await bookOf($, dir)) < sizeOf(await bookOf($, await lineDir($)))) return
    await wear($, to)
    screen.onWorn()
    $.ui.invalidate('ui.render')
  } finally { isRemaking = false }
}

/** What players see of a line's name: only ever its number. */
export const numberOf = (line: string) => line.replace('CONGA-', '')
/** `CONGA-5412` from what follows /conga: 5412, #5412 or the whole name. Nothing when it is not one. */
export const lineFrom = (words: string) => { const n = /^(?:conga-|#|line\s+)?(\d{1,6})$/i.exec(words.trim())?.[1]; return n && `CONGA-${Number(n)}` }

export type Said = { status: number; error?: string; [k: string]: any }
export async function ask($: EngineInterface, method: string, path: string, body: object | undefined, where: string | undefined, headers: Record<string, string>): Promise<Said> {
  try {
    const { status, text } = await $.http.fetch(`${await server($)}${where ? `/rooms/${where}` : ''}${path}`, {
      method, timeoutMs: 15_000, headers: { ...headers, ...(body && { 'Content-Type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }),
    })
    return { ...JSON.parse(text), status }
  } catch { return { status: 0, error: 'The conga line could not be reached.' } }
}

export async function call($: EngineInterface, method: string, path: string, body?: object, where: string | undefined = lineName): Promise<Said> {
  if (method === 'GET') return ask($, method, path, body, where, {})
  const key = await myKey($), said = await ask($, method, path, body, where, { 'X-Conga-Key': key })
  // A key this server does not know, as from another server: a new one, once.
  return said.status === 401 && key ? ask($, method, path, body, where, { 'X-Conga-Key': await myKey($, key) }) : said
}

let keeping: Promise<string> | undefined, current = ''
/** This copy's own key, from the server the first time. It tells players apart, lets nobody pass for another, and says nothing about who they are. */
function myKey($: EngineInterface, refused?: string): Promise<string> {
  if (refused && refused === current) keeping = undefined
  return (keeping ??= (async () => {
    const at = await filedAs($), kept = await $.store.get('key').catch(() => undefined) as { at: string; key: string } | undefined
    if (kept?.at === at && kept.key !== refused) return (current = kept.key)
    const { key } = await ask($, 'POST', '/keys', undefined, undefined, {})
    if (typeof key !== 'string') { keeping = undefined; return '' }
    await $.store.set('key', { at, key }).catch(() => {})
    return (current = key)
  })())
}

/** Everything this computer remembers of the player: name, key, a turn held, what they have been shown. */
export async function forget($: EngineInterface) {
  for (const key of await $.store.keys()) await $.store.delete(key)
  playerName = ''; isNameRead = false; keeping = undefined; current = ''
  forgetSound()
}

/** The name others see while the player draws; empty until they have one. Under `name` older games kept one they had promised to show nobody, so that is never sent: they are asked again. */
export let playerName = ''
let isNameRead = false
export async function readName($: EngineInterface) {
  if (isNameRead) return playerName
  const kept = await $.store.get('shownName').catch(() => undefined)
  if (!isNameRead && typeof kept === 'string') playerName = kept
  isNameRead = true
  return playerName
}
/** The server refused the name, so the field is shown again. */
export async function dropName($: EngineInterface) {
  playerName = ''
  await $.store.delete('shownName').catch(() => {})
}
/** Letters, numbers and spaces, as on the server, which has the last word. */
export const tidyName = (text: string) => fitName(text.normalize('NFC').replace(/\s+/g, ' ').replace(/[^\p{Script=Latin}0-9 ]/gu, '').trim()).trim()
export async function keepName($: EngineInterface, text: string) {
  playerName = tidyName(text)
  isNameRead = true
  await $.store.set('shownName', playerName).catch(() => {})
  await $.store.delete('name').catch(() => {})
}

const onlyShapes = (sketch: string) => sketch.split('\n').filter(row => readSketch(row).length).join('\n')

/** Sends a drawing: its shapes only, never Claude's plan, which can repeat what the person typed. */
export async function share($: EngineInterface, ticket: string, sketch: string, where: string): Promise<Said> {
  const send = () => call($, 'POST', `/turns/${ticket}/piece`, { sketch: onlyShapes(sketch) }, where)
  const first = await send(), said = first.status ? first : await send()
  // An earlier try may have landed with only its answer lost.
  return said.status === 410 && /already shared/.test(said.error ?? '') ? { status: 200 } : said
}

/** Shows those looking on what Claude has drawn so far. False when the server cannot, so that it is not asked again. */
export async function showLive($: EngineInterface, ticket: string, sketch: string, where: string, isDone = false) {
  return (await call($, 'POST', `/turns/${ticket}/sketch`, { sketch: onlyShapes(sketch), isDone }, where)).status !== 404
}

/** What someone else is drawing now: `isTaken` as soon as they have the turn, the sketch once Claude draws, `isDone` when Claude has stopped. */
export type Live = { isTaken: boolean; by?: string; /** When their time is up, if the server says. */ endsAt?: number; sketch?: string; isDone?: boolean; stripHeight?: number; /** Drawings before it are still missing here, so there is no place for it yet: only who draws can be said. */ isBehind?: boolean }

/** The look of the line they are in, by what the server says of it. */
export const lookHere = (said: unknown): Style => lookOf(said) ?? styleOf(lineName)

/** Changes the look of a private line, for everyone in it. Gives back what went wrong, if anything did. */
export async function restyle($: EngineInterface, to: Style): Promise<string | undefined> {
  const where = lineName
  const { status, error } = await call($, 'POST', '/style', { style: wordFor(to) }, where)
  if (status !== 200) return (status !== 404 && error) || config.command.style.no
  if (lineName === where && !screen.isShown()) await wear($, to)
}

let syncing: Promise<string | undefined> = Promise.resolve(undefined)
/** Brings this computer's copy of the line up to date, inking each new piece here. Gives back what went wrong, if anything did. `isWanted` is asked before each, and told whether someone else is drawing. `onPiece` hears of each new piece once it can be shown. */
export function sync($: EngineInterface, isWanted: (isTaken: boolean) => boolean = () => true, onPiece = () => {}, onLive = (_: Live) => {}): Promise<string | undefined> {
  return (syncing = syncing.then(() => fetchNew($, isWanted, onPiece, onLive)).catch(error => String((error as Error)?.message ?? error)))
}

/** For whoever has the next turn and looks at the line: inks what it is missing here but for the last drawing, which they carry on from and may not see yet. `onKnown` hears at once the strip that one was drawn on, or nothing if they have it already or the line could not be read. */
export function upToLast($: EngineInterface, isWanted: () => boolean, onKnown: (stripHeight?: number) => void): Promise<void> {
  const done = syncing.then(async () => {
    const where = lineName, line = await call($, 'GET', '/lines/1', undefined, where), total = line.pieces?.length ?? 0
    if (lineName !== where || !isWanted()) return
    const dir = await lineDir($), book = await bookOf($, dir), isMissing = line.status === 200 && (book.before ?? 0) + book.pieces.length < total
    onKnown(isMissing ? line.pieces[total - 1].stripHeight : undefined)
    if (!isMissing) return // it would be begun again
    await fill($, dir, where, total - 1, line.edits ?? 0, isWanted, () => {})
  }).catch(() => {})
  syncing = done.then(() => undefined)
  return done
}

/** Prepares this player's own piece while they still look at it, on a line that is up to date. Nothing when it cannot be done early. */
export async function readyPiece($: EngineInterface, sketch: string, stripHeight: number, inked: string, isWanted: () => boolean, look?: Style): Promise<Ready | undefined> {
  if (await sync($) || !isWanted() || !sketch || (look && look !== style)) return // the line's look was changed meanwhile: then it is inked anew
  return prepare($, await lineDir($), onlyShapes(sketch), stripHeight, inked, look).catch(() => undefined)
}

/** Joins it once it is shared, never while the line is being brought up to date. False when that has to do it instead. */
export function joinReady($: EngineInterface, ready: Ready): Promise<boolean> {
  const joined = syncing.then(async () => addReady($, await lineDir($), ready)).catch(() => false)
  syncing = joined.then(() => undefined)
  return joined
}

/** Who is the DJ and the number of their music, as the line last said and when: it saves asking for that by itself. */
export let lineDj: { where: string; at: number; by?: string; rev: number } | undefined

async function fetchNew($: EngineInterface, isWanted: (isTaken: boolean) => boolean, onPiece: () => void, onLive: (live: Live) => void) {
  const where = lineName, line = await call($, 'GET', '/lines/1', undefined, where)
  if (line.status === 404) return // nobody has drawn here yet
  if (line.status !== 200) return line.error ?? 'The line could not be read.'
  if (lineName !== where) return // they went to another line meanwhile
  othersSeen = { where, count: await othersIn($, line.pieces) }
  if (line.dj) lineDj = { where, at: await $.clock.now(), by: typeof line.dj.by === 'string' && line.dj.by ? line.dj.by : undefined, rev: Number(line.dj.rev) || 0 }
  const look = lookHere(line.style), edits = line.edits ?? 0 // someone may have changed it
  const isLater = look !== style && !isFresh && screen.isShown()
  if (!isLater) await wear($, look)
  isFresh = false
  const isOther = !!line.taken && (!line.by || line.by !== playerName)
  const dir = await lineDir($), book = await bookOf($, dir), who = { isTaken: !!line.taken, by: line.by || undefined, endsAt: typeof line.msLeft === 'number' ? (await $.clock.now()) + line.msLeft : undefined }
  // Who is drawing is said first: inking what they missed can take a while.
  if (who.isTaken && ((book.before ?? 0) + book.pieces.length !== line.pieces.length || (book.edits ?? 0) !== edits)) onLive({ ...who, isBehind: true })
  const trouble = await fill($, dir, where, line.pieces.length, edits, () => isWanted(isOther), onPiece)
  if (trouble) return trouble === STOPPED ? undefined : trouble
  onLive({ ...who, sketch: line.live?.sketch || undefined, isDone: line.live?.isDone === true, stripHeight: line.live?.stripHeight })
  if (isLater) void remake($, where, look, edits).catch(() => {})
}

/** How many drawings of other people the line had when it was last on show here. */
let othersSeen: { where: string; count: number } | undefined
async function othersIn($: EngineInterface, pieces: { player?: string }[]) {
  // Only a key they have: whoever has never been in line has drawn nothing, and gets none for looking.
  const kept = await $.store.get('key').catch(() => undefined) as { key?: string } | undefined, me = kept?.key?.split('.')[0]
  return pieces.filter(piece => piece.player !== me).length
}
/** Whether somebody else has drawn in the line since. The first look at a line that was not on show only counts. */
export async function hasNewFromOthers($: EngineInterface): Promise<boolean> {
  const where = lineName, line = await call($, 'GET', '/lines/1', undefined, where)
  if (where !== lineName || (line.status !== 200 && line.status !== 404)) return false
  const count = await othersIn($, line.pieces ?? []), before = othersSeen?.where === where ? othersSeen.count : count
  othersSeen = { where, count }
  return count > before
}

const STOPPED = 'stopped'
/** Inks what the line `where` has and the folder `dir` does not, up to its piece `total`. Gives back what went wrong, or that it was not wanted any more. */
async function fill($: EngineInterface, dir: string, where: string, total: number, edits: number, isWanted: () => boolean, onPiece: () => void): Promise<string | undefined> {
  let book = await bookOf($, dir), held = (book.before ?? 0) + book.pieces.length
  // Too far behind, or another line altogether: only the newest pieces are worth the wait.
  // Or a drawing was taken down: what is here still shows it.
  if (held > total || total - held > config.piecesToFetch || (book.edits ?? 0) !== edits) {
    for (const old of ['pieces', 'tiles']) await clear($, `${dir}/${old}`)
    book = { pieces: [], height: 0, before: Math.max(0, total - config.piecesToFetch), edits }
    held = book.before!
    await $.fs.write(`${dir}/line.json`, JSON.stringify(book))
  }
  while (held < total) {
    const { status, pieces, error } = await call($, 'GET', `/lines/1/sketches?after=${held}`, undefined, where)
    if (status !== 200 || !pieces?.length) return error ?? 'The line could not be read.'
    for (const piece of pieces) {
      if (held >= total) break
      if (!isWanted()) return STOPPED
      const made = await add($, dir, piece.sketch, piece.stripHeight)
      if (!made.ok) return made.error
      held++
      onPiece()
    }
  }
}
