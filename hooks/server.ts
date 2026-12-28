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
export async function call($: EngineInterface, method: string, path: string, body?: object, where: string | undefined = room): Promise<Said> {
  try {
    const { status, text } = await $.http.fetch(`${await server($)}${where ? `/rooms/${where}` : ''}${path}`, {
      method, timeoutMs: 15_000, ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    })
    return { ...JSON.parse(text), status }
  } catch { return { status: 0, error: 'The conga line could not be reached.' } }
}

let me: Promise<string> | undefined
/** Tells players apart, and says nothing about who they are. */
export function player($: EngineInterface): Promise<string> {
  return (me ??= (async () => {
    const kept = await $.store.get('player').catch(() => undefined)
    if (typeof kept === 'string') return kept
    const made = 'p' + [0, 1, 2].map(() => Math.random().toString(36).slice(2, 10)).join('')
    await $.store.set('player', made).catch(() => {})
    return made
  })())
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
export async function showLive($: EngineInterface, ticket: string, sketch: string, where: string) {
  return (await call($, 'POST', `/turns/${ticket}/sketch`, { sketch: onlyShapes(sketch) }, where)).status !== 404
}

/** What someone else is drawing now: `isTaken` as soon as they have the turn, the sketch once Claude draws. */
export type Live = { isTaken: boolean; sketch?: string; stripHeight?: number }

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
  if (held > total || total - held > config.piecesToFetch) {
    for (const old of ['pieces', 'tiles']) await clear($, `${dir}/${old}`)
    book = { pieces: [], height: 0, before: Math.max(0, total - config.piecesToFetch) }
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
  onLive({ isTaken: !!line.taken, sketch: line.live?.sketch || undefined, stripHeight: line.live?.stripHeight })
}
