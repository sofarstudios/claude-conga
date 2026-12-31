// Pictures. Everything is worked out inside picture/page.html, in a hidden Chrome that is started for one job and gone after it.
import type { EngineInterface } from 'claude-code'
import { config } from '../config'
import { clear, dataDir, lineDir } from './files'
import { cutOf, palette, readSketch } from './sketch'
import { style, styleIn, type Style } from './style'

export type Made = { ok: true; ms: number } | { ok: false; error: string }
type Files = Record<string, any>

const NAMES = ['Google Chrome', 'Chromium', 'Microsoft Edge', 'Brave Browser']
const LINUX = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser']

let chrome: string | undefined
export async function findChrome($: EngineInterface) {
  if (chrome) return chrome
  const own = /^\/Users\/[^/]+/.exec(await dataDir($))?.[0]
  const places = [
    ...NAMES.flatMap(n => ['', own].filter(at => at !== undefined).map(at => `${at}/Applications/${n}.app/Contents/MacOS/${n}`)),
    ...LINUX.flatMap(n => [`/usr/bin/${n}`, `/usr/local/bin/${n}`, `/snap/bin/${n}`]),
  ]
  for (const place of places) if (await $.fs.exists(place).catch(() => false)) return (chrome = place)
  throw new Error('Claude Conga needs Google Chrome to make its pictures. Install it from google.com/chrome, then try again.')
}

let count = 0
async function run($: EngineInterface, job: Record<string, unknown>, sketch: string, look: Style): Promise<Files> {
  // Only known words and numbers get through readSketch, so nothing a sketch holds can run in the page.
  return ask($, 'page.html', { ...job, SKETCH: readSketch(sketch), STYLE: look.ink, HEX: palette, PAPER: config.blank, GROUND: look.ground, LIGHTS: look.lights, small: look.small ?? config.small, haze: config.haze })
}
/** Opens one of the pages in picture/ with what it is given, and reads its answer. */
export async function ask($: EngineInterface, file: string, about: Record<string, unknown>): Promise<Files> {
  const program = await findChrome($), page = await $.fs.read(`${$.plugin.root}/picture/${file}`), given = JSON.stringify(about).replace(/</g, '\\u003c')
  const dir = `${await dataDir($)}/chrome/${await $.clock.now()}-${++count}`
  try {
    await $.fs.write(`${dir}/page.html`, page.replace('/*GIVEN*/null', () => given))
    const said = await $.process.run([program, '--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--mute-audio', '--disable-extensions',
      '--disable-background-networking', '--disable-component-update', '--disable-sync',
      // No network, beside the page's own policy.
      '--host-resolver-rules=MAP * ~NOTFOUND', '--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=<-loopback>', '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
      `--user-data-dir=${dir}/profile`, '--virtual-time-budget=10000', '--dump-dom', `file://${dir.split('/').map(encodeURIComponent).join('/')}/page.html`], { timeoutMs: config.pictureMs })
    const text = /CONGA(\{.*\})CONGA/s.exec(said.stdout)?.[1]
    if (!text) throw new Error('Chrome gave nothing back. ' + said.stderr.trim().split('\n').at(-1)?.slice(0, 160))
    const answer = JSON.parse(text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'))
    if (!answer.ok) throw new Error(answer.error)
    return answer.files
  } finally {
    void clear($, dir)
  }
}

// One Chrome at a time: several at once are slower than one after another.
let last: Promise<unknown> = Promise.resolve()

/** Does one job of picture/page.html, and gives back what it made. */
export function inChrome($: EngineInterface, job: Record<string, unknown>, sketch = '', look = style): Promise<Files> {
  const mine = last.then(() => run($, job, sketch, look))
  last = mine.catch(() => {})
  return mine
}

async function make($: EngineInterface, dir: string, work: () => Promise<Files>): Promise<Made> {
  const since = await $.clock.now()
  try {
    const files = await work()
    await Promise.all(Object.entries(files).map(([name, data]) => $.fs.write(`${dir}/${name}`, data)))
    return { ok: true, ms: (await $.clock.now()) - since }
  } catch (error) {
    const why = String((error as Error)?.message ?? error)
    return { ok: false, error: /still running after/.test(why) ? 'Chrome took too long. Try again.' : why.slice(0, 240) }
  }
}

async function bytes($: EngineInterface, file: string) {
  return (await $.fs.read(file, { as: 'bytes' })).base64
}

/** The bare page a line begins on is always the same, so it is made once for each look, and kept. With nothing above it, how high the strip is makes no difference. */
const firsts = new Map<string, Promise<Files>>()
export async function firstPage($: EngineInterface, look: Style): Promise<Files> {
  const page = await $.fs.stat(`${$.plugin.root}/picture/page.html`).catch(() => undefined), key = `${look.word} ${page?.mtimeMs}`
  const mine = firsts.get(key) ?? (async () => {
    const dir = `${await dataDir($)}/ahead/first-${look.word}`
    const had = await $.fs.read(`${dir}/first.json`).then(text => JSON.parse(text) as { key: string; names: string[] }).catch(() => undefined)
    if (had?.key === key && Array.isArray(had.names)) {
      const files = await Promise.all(had.names.map(async name => [name, { base64: await bytes($, `${dir}/${name}`) }] as const)).catch(() => undefined)
      if (files) return Object.fromEntries(files)
    }
    const files = await inChrome($, { job: 'start', stripHeight: 60 }, '', look)
    void (async () => {
      await $.fs.remove(`${dir}/first.json`).catch(() => {})
      await Promise.all(Object.entries(files).map(([name, data]) => $.fs.write(`${dir}/${name}`, data)))
      await $.fs.write(`${dir}/first.json`, JSON.stringify({ key, names: Object.keys(files) }))
    })().catch(() => {})
    return files
  })()
  firsts.set(key, mine)
  mine.catch(() => firsts.delete(key))
  return mine
}
/** Until no picture is being made. What can wait, waits for this. */
export async function whenIdle() { for (let was; was !== last;) { was = last; await was } }

/**
 * The same as `start`, from the sketch of the piece above; null when this is the first of its line, which begins on bare paper.
 * The strip is cut from that piece as it is in the line here, if it is, and inked anew if not. Only in the first case will the drawing meet it to the pixel, and `fits.txt` says so.
 */
export function startFrom($: EngineInterface, sketch: string | null, stripHeight: number, dir: string, look = style) {
  return make($, dir, async () => {
    if (!sketch) return { ...await firstPage($, look), 'fits.txt': 'yes' }
    const line = await lineDir($), end = `${line}/pieces/${String((await bookOf($, line)).pieces.length).padStart(4, '0')}`
    const isHere = await $.fs.exists(`${end}.txt`) && await $.fs.read(`${end}.txt`) === sketch
    const files = await inChrome($, { job: 'start', stripHeight, above: isHere ? await bytes($, `${end}.png`) : undefined }, sketch, look)
    return isHere ? { ...files, 'fits.txt': 'yes' } : files
  })
}

/** Makes a turn's folder ready: the strip, what crosses it, and the bare canvas. `from` is `pieces/0001`, or nothing for the starter. */
export function start($: EngineInterface, from: string | undefined, stripHeight: number, dir: string) {
  return make($, dir, async () => {
    const above = from && `${await lineDir($)}/${from}`
    return inChrome($, { job: 'start', stripHeight, above: above && await bytes($, `${above}.png`) }, await $.fs.read(above ? `${above}.txt` : `${$.plugin.root}/starter/first.txt`))
  })
}

/** Inks a sketch and joins it to its strip, if it has one, as version `version` of the turn. */
export function ink($: EngineInterface, sketch: string, dir: string, version: number, isFirst = false, look = style) {
  return make($, dir, async () => inChrome($, { job: 'draw', name: `v${version}`, isMine: true, ...(!isFirst && { strip: await bytes($, `${dir}/strip.png`), plain: await bytes($, `${dir}/strip-plain.png`) }) }, sketch, look))
}

/** How many rows of the drawing above were left off for the turn in `dir`. */
export async function cutAbove($: EngineInterface, dir: string) {
  return Number(await $.fs.read(`${dir}/cut.txt`).catch(() => 0)) || 0
}
/** What the page needs of the piece above, for one that is cut `below` rows higher up. The kept foot in flat colours is of its last rows only, so for a higher cut the whole piece is made in them. */
async function lastOf($: EngineInterface, end: string, below: number) {
  return { below, above: await bytes($, `${end}.png`), foot: below ? (await inChrome($, { job: 'flat' }, await $.fs.read(`${end}.txt`)))['flat.png'].base64 : await bytes($, `${end}-foot.png`) }
}

/** Joins a finished version to the conga line: one tall picture kept as even 16:9 tiles, so they stack without gaps at any size. */
export async function join($: EngineInterface, dir: string, version: number, stripHeight: number): Promise<Made> {
  const data = await lineDir($), H = config.full.height, book = `${data}/line.json`, name = (n: number) => String(n).padStart(4, '0')
  let line: { pieces: { top: number; stripHeight: number }[]; height: number } = { pieces: [], height: 0 }
  const joined = await make($, data, async () => {
    if (await $.fs.exists(book)) line = JSON.parse(await $.fs.read(book))
    const top = line.pieces.length ? line.height - cutOf(await $.fs.read(`${dir}/v${version}.txt`)) - stripHeight : 0, lastTile = top % H ? await bytes($, `${data}/tiles/${name(Math.floor(top / H) + 1)}-full.png`) : undefined
    const tiles = await inChrome($, { job: 'join', top, piece: await bytes($, `${dir}/v${version}-full.png`), lastTile })
    line = { pieces: [...line.pieces, { top, stripHeight }], height: top + H }
    return tiles
  })
  if (!joined.ok) return joined
  try {
    const kept = `${data}/pieces/${name(line.pieces.length)}`
    await $.fs.copy(`${dir}/v${version}.txt`, `${kept}.txt`) // so it can be measured, or inked again another way
    await $.fs.copy(`${dir}/v${version}-full.png`, `${kept}.png`)
    await $.fs.write(book, JSON.stringify(line))
    return joined
  } catch (error) {
    return { ok: false, error: String((error as Error)?.message ?? error).slice(0, 240) }
  }
}

/** What is known of a line: its pieces here, how tall they are together, how many came before the first of them, how often the server has changed a drawing, and how many rows of the last one the next will leave off. */
export type Book = { pieces: { top: number; stripHeight: number }[]; height: number; cut?: number; before?: number; edits?: number }
export async function bookOf($: EngineInterface, dir: string): Promise<Book> {
  return await $.fs.exists(`${dir}/line.json`) ? JSON.parse(await $.fs.read(`${dir}/line.json`)) : { pieces: [], height: 0 }
}

/** Inks what someone else is drawing, carrying on from the newest piece here, only to look at: nothing is kept. */
export async function inkLive($: EngineInterface, dir: string, sketch: string, stripHeight: number): Promise<string> {
  const above = `${dir}/pieces/${String((await bookOf($, dir)).pieces.length).padStart(4, '0')}`
  const files = await inChrome($, { job: 'draw', name: 'live', stripHeight, ...await lastOf($, above, cutOf(sketch)) }, sketch, style)
  return files['live-small.png'].base64
}

/** A piece inked and cut for the line in `dir`, not yet part of it: `end` is the line it was made to follow. */
export type Ready = { files: Files; end: string; book: Book }
const endOf = (book: Book) => JSON.stringify([book.before ?? 0, book.pieces.length, book.height, book.edits ?? 0])

/** Does the slow part of adding a piece, so that it can be done before the piece is shared. `inked` is where this player's own is already in ink, such as `turns/123/v2`: then it is only cut to fit, unless its strip was inked apart from the line. */
export async function prepare($: EngineInterface, dir: string, sketch: string, stripHeight: number, inked?: string, look = styleIn(dir)): Promise<Ready> {
  const book = await bookOf($, dir), H = config.full.height, name = (n: number) => String(n).padStart(4, '0'), n = book.pieces.length
  const below = n ? cutOf(sketch) : 0, top = n ? book.height - below - stripHeight : 0
  const lastTile = top % H ? await bytes($, `${dir}/tiles/${name(Math.floor(top / H) + 1)}-full.png`) : undefined
  const mine = inked && await $.fs.exists(inked.replace(/[^/]*$/, 'fits.txt')) && { piece: await bytes($, `${inked}-full.png`), foot: await bytes($, `${inked}-foot.png`) }
  const files: Files = mine ? { [`pieces/${name(n + 1)}.png`]: { base64: mine.piece }, [`pieces/${name(n + 1)}-foot.png`]: { base64: mine.foot }, ...await inChrome($, { job: 'join', top, piece: mine.piece, lastTile }, '', look) } : await inChrome($, {
    job: 'add', top, stripHeight, name: `pieces/${name(n + 1)}`,
    ...(n ? await lastOf($, `${dir}/pieces/${name(n)}`, below) : {}),
    lastTile,
  }, sketch, look)
  const cut = Number(mine ? await $.fs.read(`${inked}-cut.txt`).catch(() => 0) : files[`pieces/${name(n + 1)}-cut.txt`]) || 0
  delete files[`pieces/${name(n + 1)}-cut.txt`]
  return { files: { ...files, [`pieces/${name(n + 1)}.txt`]: sketch }, end: endOf(book), book: { ...book, cut, pieces: [...book.pieces, { top, stripHeight }], height: top + H } }
}

/** Makes a prepared piece part of the line. False if the line has changed since, and nothing is written. */
export async function addReady($: EngineInterface, dir: string, ready: Ready) {
  if (endOf(await bookOf($, dir)) !== ready.end) return false
  await Promise.all(Object.entries(ready.files).map(([file, data]) => $.fs.write(`${dir}/${file}`, data)))
  await $.fs.write(`${dir}/line.json`, JSON.stringify(ready.book)) // last, so that a piece cut short is simply made again
  return true
}

/** Inks someone's piece and joins it to the line in `dir`, in one go. */
export function add($: EngineInterface, dir: string, sketch: string, stripHeight: number): Promise<Made> {
  return make($, dir, async () => {
    await addReady($, dir, await prepare($, dir, sketch, stripHeight))
    return {}
  })
}
