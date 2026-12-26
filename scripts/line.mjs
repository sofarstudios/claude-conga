// The whole conga line, kept as one tall picture cut into even 16:9 tiles.
//   node line.mjs add <piece-full.png> <strip height, full-size px> <data dir>
//   node line.mjs reset <data dir>       (moves the old one to data/archive)
//
// Each piece overlaps the one above by its strip, which it already fades out of, so laying
// it over that strip shows the overlap once. Even tiles then stack without gaps at any size.
import fs from 'node:fs'; import path from 'node:path'
import { config } from '../config.mjs'; import { decode, encode, palette, shrink } from './png.mjs'

const { width: W, height: H } = config.full, ROW = W * 3
const name = n => String(n).padStart(4, '0')

function add(file, stripHeight, data) {
  const art = decode(fs.readFileSync(file)), stateFile = path.join(data, 'line.json')
  const state = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : { pieces: [], height: 0 }
  const top = state.pieces.length ? state.height - stripHeight : 0, height = top + H
  for (const d of ['tiles', 'pieces']) fs.mkdirSync(path.join(data, d), { recursive: true })
  const blank = [1, 3, 5].map(i => parseInt(config.blank.slice(i, i + 2), 16)), sizes = []
  // Only the tiles the new piece touches are cut again.
  for (let t = Math.floor(top / H); t * H < height; t++) {
    const at = s => path.join(data, 'tiles', `${name(t + 1)}-${s}.png`)
    const img = t * H < top ? decode(fs.readFileSync(at('full'))) : { w: W, h: H, rgb: Buffer.alloc(H * ROW) }
    for (let y = Math.max(0, top - t * H); y < H; y++) {
      const from = t * H + y - top
      if (from < H) art.rgb.copy(img.rgb, y * ROW, from * ROW, (from + 1) * ROW)
      else for (let x = 0; x < W; x++) img.rgb.set(blank, y * ROW + x * 3)
    }
    // A tile can hold parts of two pieces, each with its own 128 colours: 256 keeps both exact.
    for (const [s, i] of [['full', img], ['small', shrink(img, config.small.width, config.small.height)]]) {
      const png = encode(i, palette(i.rgb, 256))
      fs.writeFileSync(at(s), png); sizes.push(png.length)
    }
  }
  state.pieces.push({ top, stripHeight }); state.height = height
  const kept = path.join(data, 'pieces', name(state.pieces.length)), sketch = file.replace(/-full\.png$/, '.txt')
  fs.copyFileSync(file, `${kept}.png`)
  if (fs.existsSync(sketch)) fs.copyFileSync(sketch, `${kept}.txt`) // so it can be measured, or inked again another way
  fs.writeFileSync(stateFile, JSON.stringify(state))
  return { ok: true, pieces: state.pieces.length, height, sizes }
}

function reset(data) {
  const old = ['tiles', 'pieces', 'line.json'].filter(f => fs.existsSync(path.join(data, f)))
  const to = path.join(data, 'archive', String(Date.now()))
  fs.mkdirSync(to, { recursive: true })
  for (const f of old) fs.renameSync(path.join(data, f), path.join(to, f))
  return { ok: true }
}

const [mode, a, b, c] = process.argv.slice(2)
let result
try { result = mode === 'add' ? add(a, Number(b), c) : reset(a) } catch (error) { result = { ok: false, error: error.message } }
console.log(JSON.stringify(result))
