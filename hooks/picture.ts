// Pictures. Everything is worked out inside picture/page.html, in a hidden Chrome that is started for one job and gone after it.
import type { EngineInterface } from 'claude-code'
import { config } from '../config'
import { clear, dataDir } from './files'
import { palette, readSketch } from './sketch'

export type Made = { ok: true; ms: number } | { ok: false; error: string }
type Files = Record<string, any>

const NAMES = ['Google Chrome', 'Chromium', 'Microsoft Edge', 'Brave Browser']
const LINUX = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser']

let chrome: string | undefined
async function findChrome($: EngineInterface) {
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
async function run($: EngineInterface, job: Record<string, unknown>, sketch: string): Promise<Files> {
  const program = await findChrome($), page = await $.fs.read(`${$.plugin.root}/picture/page.html`)
  // Only known words and numbers get through readSketch, so nothing a sketch holds can run in the page.
  const given = JSON.stringify({ ...job, SKETCH: readSketch(sketch), STYLE: config.inkStyle, HEX: palette, PAPER: config.blank, small: config.small }).replace(/</g, '\\u003c')
  const dir = `${await dataDir($)}/chrome/${await $.clock.now()}-${++count}`
  try {
    await $.fs.write(`${dir}/page.html`, page.replace('/*GIVEN*/null', () => given))
    const said = await $.process.run([program, '--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--mute-audio', '--disable-extensions',
      '--disable-background-networking', '--disable-component-update', '--disable-sync',
      // No network, beside the page's own policy.
      '--host-resolver-rules=MAP * ~NOTFOUND', '--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=<-loopback>', '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
      `--user-data-dir=${dir}/profile`, '--virtual-time-budget=10000', '--dump-dom', `file://${dir.split('/').map(encodeURIComponent).join('/')}/page.html`], { timeoutMs: config.pictureMs })
    const text = /CONGA(\{.*\})CONGA/s.exec(said.stdout)?.[1]
    if (!text) throw new Error('Chrome gave no picture back. ' + said.stderr.trim().split('\n').at(-1)?.slice(0, 160))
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
export function inChrome($: EngineInterface, job: Record<string, unknown>, sketch = ''): Promise<Files> {
  const mine = last.then(() => run($, job, sketch))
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

/** Makes a turn's folder ready: the strip, what crosses it, and the bare canvas. `from` is `pieces/0001`, or nothing for the starter. */
export function start($: EngineInterface, from: string | undefined, stripHeight: number, dir: string) {
  return make($, dir, async () => {
    const above = from && `${await dataDir($)}/${from}`
    return inChrome($, { job: 'start', stripHeight, above: above && await bytes($, `${above}.png`) }, await $.fs.read(above ? `${above}.txt` : `${$.plugin.root}/starter/first.txt`))
  })
}

/** Inks a sketch and joins it to its strip, as version `version` of the turn. */
export function ink($: EngineInterface, sketch: string, dir: string, version: number) {
  return make($, dir, async () => inChrome($, { job: 'draw', name: `v${version}`, strip: await bytes($, `${dir}/strip.png`), plain: await bytes($, `${dir}/strip-plain.png`) }, sketch))
}

/** Joins a finished version to the conga line: one tall picture kept as even 16:9 tiles, so they stack without gaps at any size. */
export async function join($: EngineInterface, dir: string, version: number, stripHeight: number): Promise<Made> {
  const data = await dataDir($), H = config.full.height, book = `${data}/line.json`, name = (n: number) => String(n).padStart(4, '0')
  let line: { pieces: { top: number; stripHeight: number }[]; height: number } = { pieces: [], height: 0 }
  const joined = await make($, data, async () => {
    if (await $.fs.exists(book)) line = JSON.parse(await $.fs.read(book))
    const top = line.pieces.length ? line.height - stripHeight : 0, lastTile = top % H ? await bytes($, `${data}/tiles/${name(Math.floor(top / H) + 1)}-full.png`) : undefined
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
