// The game's own settings, shorthand and picture page, for use outside Claude Code. Only the crowd needs Node; players do not.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import * as node from 'node:module'

const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
if (!node.stripTypeScriptTypes) { console.error('The crowd needs Node 22.13 or newer.'); process.exit(2) }
process.removeAllListeners('warning').on('warning', w => { if (w.name !== 'ExperimentalWarning') console.error(w) })
const load = file => import('data:text/javascript,' + encodeURIComponent(node.stripTypeScriptTypes(read(file))))
export const { config } = await load('config.ts')
export const { palette, readSketch, textures } = await load('hooks/sketch.ts')
export const starter = read('starter/first.txt')
/** What a server keeps of a drawing: the lines the shorthand knows, and no comments. */
export const kept = sketch => sketch.split('\n').filter(row => readSketch(row).length).join('\n')

const page = read('picture/page.html')
const filled = (html, job, sketch) => html.replace('/*GIVEN*/null', () => JSON.stringify({ ...job, SKETCH: readSketch(sketch), STYLE: config.inkStyle, HEX: palette, PAPER: config.blank, small: config.small }).replace(/</g, '\\u003c'))
/** A page that only inks a sketch and leaves it on show: the first of the two scripts. */
export const inkedPage = sketch => filled(page.slice(0, page.indexOf('</script>') + 9), {}, sketch)

const NAMES = ['Google Chrome', 'Chromium', 'Microsoft Edge', 'Brave Browser'], LINUX = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser']
const findChrome = () => [...NAMES.flatMap(n => ['', os.homedir()].map(at => `${at}/Applications/${n}.app/Contents/MacOS/${n}`)), ...LINUX.flatMap(n => [`/usr/bin/${n}`, `/usr/local/bin/${n}`, `/snap/bin/${n}`])].find(p => fs.existsSync(p))

async function run(job, sketch) {
  const chrome = findChrome()
  if (!chrome) throw new Error('Google Chrome is needed to make pictures.')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'conga-crowd-'))
  try {
    fs.writeFileSync(`${dir}/page.html`, filled(page, job, sketch))
    // As hooks/picture.ts starts it, with no network.
    const said = await new Promise((done, fail) => {
      let out = ''
      const it = spawn(chrome, ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--mute-audio', '--disable-extensions', '--disable-background-networking', '--disable-component-update', '--disable-sync',
        '--host-resolver-rules=MAP * ~NOTFOUND', '--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=<-loopback>', '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
        `--user-data-dir=${dir}/profile`, '--virtual-time-budget=10000', '--dump-dom', `file://${dir}/page.html`], { stdio: ['ignore', 'pipe', 'ignore'], timeout: config.pictureMs, killSignal: 'SIGKILL' })
      it.stdout.setEncoding('utf8').on('data', d => (out += d)); it.on('error', fail).on('close', () => done(out))
    })
    const text = /CONGA(\{.*\})CONGA/s.exec(said)?.[1]
    if (!text) throw new Error('Chrome gave no picture back.')
    const answer = JSON.parse(text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'))
    if (!answer.ok) throw new Error(answer.error)
    return answer.files
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }) }
}
// One Chrome at a time, as in the game.
let last = Promise.resolve()
const inChrome = (job, sketch) => { const mine = last.then(() => run(job, sketch)); last = mine.catch(() => {}); return mine }

/** What a player's own game makes of the piece above: { strip, plain, edges }. */
export async function startPictures(above, stripHeight) {
  const files = await inChrome({ job: 'start', stripHeight }, above)
  return { strip: files['strip.png'].base64, plain: files['strip-plain.png'].base64, edges: files['edges.txt'] }
}
/** The small picture of a sketch, as the player sees it before sharing. */
export const draw = async (sketch, strip) => (await inChrome({ job: 'draw', name: 'v', strip }, sketch))['v-small.png'].base64
