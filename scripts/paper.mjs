// Makes starter/paper.png, the sheet behind the start screen: the ink's own bare paper, at the size drawings are shown.
// Run it again when the paper in ink.html changes: sh scripts/run.sh paper.mjs
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url'
import { decode, encode, palette } from './png.mjs'
const here = path.dirname(fileURLToPath(import.meta.url)), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'conga-paper-'))
try {
  fs.writeFileSync(path.join(dir, 'v1.txt'), '# bare paper\n')
  const said = JSON.parse(spawnSync('/bin/sh', [path.join(here, 'run.sh'), 'render.mjs', 'render', path.join(dir, 'v1.txt'), dir, '1'], { encoding: 'utf8' }).stdout)
  if (!said.ok) throw new Error(said.error)
  const { w, h, rgb } = decode(fs.readFileSync(path.join(dir, 'v1-small.png'))), SHEETS = 3
  // Every other sheet is upside down, so that the edges meet without a seam.
  const tall = Buffer.alloc(w * h * 3 * SHEETS)
  for (let y = 0; y < h * SHEETS; y++) { const n = y % h, from = (y / h | 0) % 2 ? h - 1 - n : n; rgb.copy(tall, y * w * 3, from * w * 3, (from + 1) * w * 3) }
  const png = encode({ w, h: h * SHEETS, rgb: tall }, palette(tall, 24))
  fs.writeFileSync(path.join(here, '../starter/paper.png'), png)
  console.log(`starter/paper.png is ${w}x${h * SHEETS}, ${png.length} bytes`)
} finally { fs.rmSync(dir, { recursive: true, force: true }) }
