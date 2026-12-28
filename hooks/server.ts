// Playing with other people: the calls to the server, and this computer's copy of the line being played on.
import type { EngineInterface } from 'claude-code'
import { config } from '../config'
import { clear, dataDir, isWorkingCopy, lineDir, setLine } from './files'
import { add, bookOf } from './picture'
import { readSketch } from './sketch'

/** The line everyone is in until they go to another. */
export const EVERYONE = 'CONGA-0'
export let room = EVERYONE

let address: Promise<string> | undefined
/** Where the server is; empty when there is none, and then the game is played alone. A working copy can name its own in `data/server.txt`, or say `none`. */
export function server($: EngineInterface): Promise<string> {
  return (address ??= (async () => {
    const own = await isWorkingCopy($) ? await $.fs.read(`${$.plugin.root}/data/server.txt`).catch(() => '') : ''
    return (own.trim() ? /^https?:\/\/\S+/.exec(own)?.[0] ?? '' : config.server).replace(/\/$/, '')
  })())
}

/** Goes to a line. Each keeps its pictures apart from the others, and from what was drawn alone. */
export async function enter($: EngineInterface, name: string) {
  room = name
  const at = await server($)
  if (at) setLine(`${await dataDir($)}/rooms/${at.replace(/^\w+:\/\//, '').replace(/[^\w.-]/g, '-')}/${name}`)
}

/** `CONGA-5412` from what follows /conga: 5412, #5412 or the whole name. Nothing when it is not one. */
export const roomFrom = (words: string) => { const n = /^(?:conga-|#)?(\d{1,6})$/i.exec(words.trim())?.[1]; return n && `CONGA-${Number(n)}` }

export type Said = { status: number; error?: string; [k: string]: any }
export async function ask($: EngineInterface, method: string, path: string, body: object | undefined, where: string | undefined, headers: Record<string, string>): Promise<Said> {
  try {
    const { status, text } = await $.http.fetch(`${await server($)}${where ? `/rooms/${where}` : ''}${path}`, {
      method, timeoutMs: 15_000, headers: { ...headers, ...(body && { 'Content-Type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }),
    })
    return { ...JSON.parse(text), status }
  } catch { return { status: 0, error: 'The conga line could not be reached.' } }
}

export async function call($: EngineInterface, method: string, path: string, body?: object, where: string | undefined = room): Promise<Said> {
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
    const at = await server($), kept = await $.store.get('key').catch(() => undefined) as { at: string; key: string } | undefined
    if (kept?.at === at && kept.key !== refused) return (current = kept.key)
    const { key } = await ask($, 'POST', '/keys', undefined, undefined, {})
    if (typeof key !== 'string') { keeping = undefined; return '' }
    await $.store.set('key', { at, key }).catch(() => {})
    return (current = key)
  })())
}

/** For the maker, whose copy has the password in server/.admin: takes a drawing down, or puts it back. */
export function adminFile($: EngineInterface) { return `${$.plugin.root}/server/.admin` }
export async function takeDown($: EngineInterface, words: string): Promise<string> {
  const [, n, number, isBlocked, isUndone] = /^(\d+|last)(?:\s+(?:conga-)?(\d+))?(?:\s+(block)|\s+(undo))?$/i.exec(words.trim()) ?? []
  if (!n) return 'Say which drawing: /conga-remove 12, or /conga-remove last. Add a line\'s number for another line, as in 12 5412. Add block to shut out whoever sent it, or undo to put it back.'
  const where = number ? `CONGA-${Number(number)}` : room
  const said = await ask($, 'POST', '/remove', { n: n.toLowerCase() === 'last' ? 'last' : Number(n), isBlocked: !!isBlocked, isUndone: !!isUndone }, where, { 'X-Conga-Admin': (await $.fs.read(adminFile($))).trim() })
  if (said.status !== 200) return `Nothing was changed: ${said.error}`
  if (where === room) void sync($)
  return isUndone ? `Drawing ${said.n} in ${where} is back, and its player may draw.` : `Drawing ${said.n} in ${where} is down, with a curtain in its place.${isBlocked ? ' Its player can no longer draw.' : ''} To put it back: /conga-remove ${said.n}${number ? ` ${number}` : ''} undo`
}

/** The name the player gave, kept on this computer and sent nowhere; empty until they have. */
export let playerName = ''
let isNameRead = false
export async function readName($: EngineInterface) {
  if (isNameRead) return playerName
  const kept = await $.store.get('name').catch(() => undefined)
  if (!isNameRead && typeof kept === 'string') playerName = kept
  isNameRead = true
  return playerName
}
export const tidyName = (text: string) => [...text.replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, config.nameLetters).join('').trim()
export async function keepName($: EngineInterface, text: string) {
  playerName = tidyName(text)
  isNameRead = true
  await $.store.set('name', playerName).catch(() => {})
}

const onlyShapes = (sketch: string) => sketch.split('\n').filter(row => readSketch(row).length).join('\n')

/** Sends a drawing: its shapes only, never Claude's plan, which can repeat what the person typed. */
export async function share($: EngineInterface, ticket: string, sketch: string, where: string): Promise<Said> {
  const send = () => call($, 'POST', `/turns/${ticket}/piece`, { sketch: onlyShapes(sketch) }, where)
  const said = await send()
  if (said.status) return said
  const again = await send()
  // The first try may have landed with only its answer lost.
  return again.status === 410 && /already shared/.test(again.error ?? '') ? { status: 200 } : again
}

/** Shows those looking on what Claude has drawn so far. False when the server cannot, so that it is not asked again. */
export async function showLive($: EngineInterface, ticket: string, sketch: string, where: string, isDone = false) {
  return (await call($, 'POST', `/turns/${ticket}/sketch`, { sketch: onlyShapes(sketch), isDone }, where)).status !== 404
}

/** What someone else is drawing now: `isTaken` as soon as they have the turn, the sketch once Claude draws, `isDone` when Claude has stopped. */
export type Live = { isTaken: boolean; sketch?: string; isDone?: boolean; stripHeight?: number }

let syncing: Promise<string | undefined> = Promise.resolve(undefined)
/** Brings this computer's copy of the line up to date, inking each new piece here. Gives back what went wrong, if anything did. `onPiece` hears of each new piece once it can be shown. */
export function sync($: EngineInterface, isWanted = () => true, onPiece = () => {}, onLive = (_: Live) => {}): Promise<string | undefined> {
  return (syncing = syncing.then(() => fetchNew($, isWanted, onPiece, onLive)).catch(error => String((error as Error)?.message ?? error)))
}

async function fetchNew($: EngineInterface, isWanted: () => boolean, onPiece: () => void, onLive: (live: Live) => void) {
  const dir = await lineDir($), where = room, line = await call($, 'GET', '/lines/1', undefined, where)
  if (line.status === 404) return // nobody has drawn here yet
  if (line.status !== 200) return line.error ?? 'The line could not be read.'
  const total = line.pieces.length as number
  let book = await bookOf($, dir), held = (book.before ?? 0) + book.pieces.length
  // Too far behind, or another line altogether: only the newest pieces are worth the wait.
  // Or a drawing was taken down: what is here still shows it.
  if (held > total || total - held > config.piecesToFetch || (book.edits ?? 0) !== (line.edits ?? 0)) {
    for (const old of ['pieces', 'tiles']) await clear($, `${dir}/${old}`)
    book = { pieces: [], height: 0, before: Math.max(0, total - config.piecesToFetch), edits: line.edits ?? 0 }
    held = book.before!
    await $.fs.write(`${dir}/line.json`, JSON.stringify(book))
  }
  while (held < total) {
    const { status, pieces, error } = await call($, 'GET', `/lines/1/sketches?after=${held}`, undefined, where)
    if (status !== 200 || !pieces.length) return error ?? 'The line could not be read.'
    for (const piece of pieces) {
      if (!isWanted()) return
      const made = await add($, dir, piece.sketch, piece.stripHeight)
      if (!made.ok) return made.error
      held++
      onPiece()
    }
  }
  onLive({ isTaken: !!line.taken, sketch: line.live?.sketch || undefined, isDone: line.live?.isDone === true, stripHeight: line.live?.stripHeight })
}
