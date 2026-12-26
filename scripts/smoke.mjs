// Plays two pieces end to end with a real browser and no model: node scripts/smoke.mjs
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'; import net from 'node:net'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url'
import { config } from '../config.mjs'
import { decode } from './png.mjs'
const here = path.dirname(fileURLToPath(import.meta.url)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'conga-smoke-')), strip = 103
const run = (...args) => {
  const r = spawnSync('/bin/sh', [path.join(here, 'run.sh'), ...args], { encoding: 'utf8' }), said = JSON.parse(r.stdout || '{"ok":false,"error":"no answer"}')
  if (!said.ok) throw new Error(`${args[0]} ${args[1]}: ${said.error} ${r.stderr}`)
  return said
}
// A door on this computer that a drawing will knock on. Nobody may come through, once we know the bell works.
let knocks = 0
const door = net.createServer(s => { knocks++; s.on('error', () => {}); s.destroy() }), heard = () => new Promise(r => setTimeout(r, 200))
await new Promise(r => door.listen(0, '127.0.0.1', r))
const { port } = door.address()
try {
  spawnSync(process.execPath, ['-e', `require('net').connect(${port}, '127.0.0.1').on('connect', () => process.exit())`])
  await heard()
  if (knocks !== 1) throw new Error('The network check itself does not work.')
  let from = path.join(here, '../starter/first.png')
  for (const n of [1, 2]) {
    const dir = path.join(tmp, `turn${n}`); fs.mkdirSync(dir)
    run('render.mjs', 'prepare', from, `${strip}`, dir)
    fs.writeFileSync(path.join(dir, 'v1.html'), `<!doctype html><html><body style="margin:0"><canvas id="c" width="1920" height="1080"></canvas><script>
fetch('http://127.0.0.1:${port}/').catch(() => {});
new Image().src = 'http://127.0.0.1:${port}/a.png';
try { new WebSocket('ws://127.0.0.1:${port}/') } catch {}
const x = document.getElementById('c').getContext('2d');
x.fillStyle = '#e9e6df'; x.fillRect(0, 0, 1920, 1080);
x.fillStyle = '#e4572e'; x.fillRect(${400 * n}, 0, 150, 1080);</script></body></html>`)
    run('render.mjs', 'render', path.join(dir, 'v1.html'), dir, '1')
    await heard()
    if (knocks !== 1) throw new Error('A drawing got through to the network.')
    from = path.join(dir, 'v1-full.png')
    run('line.mjs', 'add', from, `${strip}`, path.join(tmp, 'data'))
  }
  // The same in shorthand, each piece carrying on from the sketch before it.
  from = path.join(here, '../starter/first.txt')
  for (const n of [1, 2]) {
    const dir = path.join(tmp, `sketch${n}`); fs.mkdirSync(dir)
    run('render.mjs', 'prepare', from, `${strip}`, dir)
    const edges = fs.readFileSync(path.join(dir, 'edges.txt'), 'utf8')
    if (!edges.includes(n === 1 ? '. red, 127px wide, starts M' : '. green,')) throw new Error('The hand-offs of a sketch were not found: ' + edges)
    fs.writeFileSync(path.join(dir, 'v1.txt'), 'limb green 90 lattice M400 0C500 400 900 500 900 1150\nshape yellow M600 300L1100 300L900 800Z\ndots pink 20 200 200 300 300\n')
    run('render.mjs', 'render', path.join(dir, 'v1.txt'), dir, '1')
    run('line.mjs', 'add', path.join(dir, 'v1-full.png'), `${strip}`, path.join(tmp, 'inked'))
    from = path.join(tmp, `inked/pieces/000${n}.png`)
  }
  // A broad body cut by the edge is handed over whole, even when it covers more of the row than the paper does.
  const block = path.join(tmp, 'block'); fs.mkdirSync(block)
  fs.writeFileSync(path.join(block, 'house.txt'), 'shape cream M400 300L1600 300L1600 1150L400 1150Z\nshape green M900 800L1050 800L1050 1150L900 1150Z\n')
  run('render.mjs', 'prepare', path.join(block, 'house.txt'), `${strip}`, block)
  const whole = fs.readFileSync(path.join(block, 'edges.txt'), 'utf8')
  if (!/^1\. a cream BLOCK, 1[12]\d\dpx wide: left side M\d+ 0L\d+ 103, right side .*inside it green from x \d+ to \d+$/.test(whole)) throw new Error('A broad body was not handed over whole: ' + whole)
  // Several strokes on one line stay apart, and a thick one keeps its colour.
  const apart = path.join(tmp, 'apart'); fs.mkdirSync(apart)
  fs.writeFileSync(path.join(apart, 'v1.txt'), 'line yellow 40 M300 500h200M1300 500h200\nline dark 40 M300 800l200 0m800 0l200 0\nline dark 20 M300 1000h1200\n')
  run('render.mjs', 'render', path.join(apart, 'v1.txt'), apart, '1')
  const sheet = decode(fs.readFileSync(path.join(apart, 'v1-full.png'))), at = (x, y) => [...sheet.rgb.subarray((y * sheet.w + x) * 3, (y * sheet.w + x) * 3 + 3)]
  if ([[900, 500], [900, 800]].some(p => at(...p)[0] < 200)) throw new Error('Separate strokes were joined into one.')
  const [red, , blue] = at(400, 500)
  if (red < 150 || red - blue < 60) throw new Error(`A thick yellow line lost its colour: ${at(400, 500)}`)
  const state = JSON.parse(fs.readFileSync(path.join(tmp, 'data/line.json'), 'utf8')), tall = config.full.height * 2 - strip
  if (state.pieces.length !== 2 || state.height !== tall) throw new Error(`The conga line came out ${state.height}px tall with ${state.pieces.length} pieces, not ${tall}px with 2.`)
  console.log('Two pieces drawn and joined each way, cut off from the network.')
} finally { door.close(); fs.rmSync(tmp, { recursive: true, force: true }) }
