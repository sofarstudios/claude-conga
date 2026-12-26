// Stands in for the server. Prints one line of JSON: { ok, ... } or { ok: false, error }.
//   node render.mjs prepare <previous-full.png> <strip height, full-size px> <turn dir>
//   A previous piece drawn in shorthand has its sketch beside it: <previous>.txt. The starter is a sketch alone.
//   node render.mjs render  <page.html, or sketch.txt to be inked> <turn dir> <version>
import { spawn } from 'node:child_process'
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import vm from 'node:vm'
import { config } from '../config.mjs'; import { findChrome } from './chrome.mjs'; import { palette as colours, readSketch } from './sketch.mjs'; import { decode, crop, palette, encode, shrink } from './png.mjs'

const { width: W, height: H } = config.full
const hex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('')
const unhex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16))

const save = (file, img) => { const png = encode(img, palette(img.rgb, config.colors)); fs.writeFileSync(file, png); return png.length }
const saveBoth = (stem, img) => ({ fullBytes: save(`${stem}-full.png`, img), smallBytes: save(`${stem}-small.png`, shrink(img, config.small.width, config.small.height)) })

// One row of pixels as runs of colour: where each shape crosses it, to the pixel.
function runs(img, y) {
  const at = x => [...img.rgb.subarray((y * img.w + x) * 3, (y * img.w + x) * 3 + 3)]
  const far = (a, b) => Math.max(...a.map((v, k) => Math.abs(v - b[k])))
  const out = []; let from = 0
  for (let x = 1; x <= img.w; x++) if (x === img.w || far(at(x), at(x - 1)) > 10) { if (x - from >= 4) out.push([from, x, hex(at((from + x) >> 1))]); from = x }
  // Join neighbours that only an antialiased edge kept apart.
  return out.reduce((all, r) => { const p = all.at(-1); if (p && far(unhex(p[2]), unhex(r[2])) <= 10) p[1] = r[1]; else all.push(r); return all }, []).slice(0, 60)
}

// Claude is stopped when its time is up. Go back to the last point where the script still reads as whole, and close the page.
function mend(html) {
  if (/<\/html>/i.test(html)) return html
  const open = html.toLowerCase().lastIndexOf('<script'), start = html.indexOf('>', open) + 1
  if (open < 0 || html.toLowerCase().indexOf('</script', open) > 0 || !start) return html.slice(0, html.lastIndexOf('>') + 1) + '</svg></body></html>'
  const code = html.slice(start)
  for (let end = code.length; end > 0; end = Math.max(code.lastIndexOf('\n', end - 1), code.lastIndexOf(';', end - 1)))
    try { new vm.Script(code.slice(0, end)); return html.slice(0, start) + code.slice(0, end) + '\n</script></body></html>' } catch {}
  throw new Error('Claude ran out of time before drawing anything. Try again.')
}

const far = (a, b) => Math.max(...unhex(a).map((v, k) => Math.abs(v - unhex(b)[k])))

/**
 * The hand-offs: things that cross row y, for the next player to pick up. The ground is the colour that
 * covers most of the row, with anything close to it (stripes, grain, a fade); what stands out from it was drawn.
 */
function handoffs(img, y, up, paper) {
  const all = runs(img, y), weight = new Map()
  for (const [a, b, c] of all) { const near = [...weight.keys()].find(k => far(k, c) <= 40) ?? c; weight.set(near, (weight.get(near) ?? 0) + b - a) }
  const ground = paper ?? [...weight].sort((a, b) => b[1] - a[1])[0]?.[0] ?? config.blank
  // Runs that touch are one part, outline and fill together, unless that makes something too wide to be a part.
  const parts = []
  for (const run of all.filter(r => far(r[2], ground) > (paper ? 5 : 40))) {
    const p = parts.at(-1)
    if (p && run[0] - p.at(-1)[1] <= 6 && run[1] - p[0][0] <= img.w * 0.16) p.push(run); else parts.push([run])
  }
  const found = parts.map(p => ({ from: p[0][0], to: p.at(-1)[1], colour: p.reduce((w, r) => (r[1] - r[0] > w[1] - w[0] ? r : w))[2] }))
    .filter(p => p.to - p.from >= 8).sort((a, b) => (b.to - b.from) - (a.to - a.from)).slice(0, 10).sort((a, b) => a.from - b.from)
  // Which way each is heading: where the same colour sat a little higher up.
  const above = up > 0 ? runs(img, y - up) : []
  for (const p of found) {
    const mid = (p.from + p.to) / 2, was = above.filter(r => far(r[2], p.colour) <= 24 && Math.abs(Math.log2((r[1] - r[0]) / (p.to - p.from))) < 1).map(r => (r[0] + r[1]) / 2).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0]
    p.lean = was === undefined || Math.abs(mid - was) > up * 1.2 ? null : +((mid - was) / up).toFixed(2) // null: not clear
  }
  return { ground, found }
}

/**
 * The same for a sketch in flat colours, where the paper is known exactly. Things that touch are one mass. A mass too
 * wide to be a limb is a block: a body the edge cut through, handed over by its two sides and what is inside it.
 */
function masses(img, y) {
  const out = []
  for (const r of runs(img, y).filter(r => far(r[2], config.blank) > 5)) { const m = out.at(-1); if (m && r[0] - m.at(-1)[1] <= 6) m.push(r); else out.push([r]) }
  return out.map(m => ({ from: m[0][0], to: m.at(-1)[1], runs: m }))
}
function sketchHandoffs(img) {
  const wide = img.w * 0.12, foot = masses(img, img.h - 1), head = masses(img, 0)
  const blocks = foot.filter(m => m.to - m.from > wide).map(m => {
    const size = new Map(); for (const [a, b, c] of m.runs) size.set(c, (size.get(c) ?? 0) + b - a)
    const colour = [...size].sort((a, b) => b[1] - a[1])[0][0]
    // Its sides at the top of the strip, if it is the same body there.
    const over = head.filter(t => t.from < m.to && t.to > m.from), up = over.length === 1 && Math.max(Math.abs(over[0].from - m.from), Math.abs(over[0].to - m.to)) <= img.h * 2 ? over[0] : m
    return { from: m.from, to: m.to, colour, lean: null, top: [up.from, up.to], inside: m.runs.filter(q => q[2] !== colour && q[1] - q[0] >= 8).map(([from, to, c]) => ({ from, to, colour: c })) }
  })
  const limbs = handoffs(img, img.h - 1, img.h >> 1, config.blank).found.filter(p => !blocks.some(b => p.from < b.to && p.to > b.from))
  return [...blocks, ...limbs].sort((a, b) => a.from - b.from)
}

const inkPage = (sketch, style) => fs.readFileSync(new URL('./ink.html', import.meta.url), 'utf8')
  .replace('/*GIVEN*/null', () => JSON.stringify({ SKETCH: readSketch(sketch), STYLE: style, HEX: colours, PAPER: config.blank }).replace(/</g, '\\u003c'))
const inked = async (sketch, style) => decode((await shoot(inkPage(sketch, style))).png)
const nameOf = c => Object.keys(colours).reduce((a, b) => (far(colours[b], c) < far(colours[a], c) ? b : a))

async function prepare(prevFile, stripHeight, dir) {
  const blank = { w: W, h: H, rgb: Buffer.alloc(W * H * 3) }, bg = unhex(config.blank)
  for (let i = 0; i < W * H; i++) blank.rgb.set(bg, i * 3)
  const sketchFile = prevFile.replace(/\.png$/, '.txt'), sketch = config.inkStyle && fs.existsSync(sketchFile) ? fs.readFileSync(sketchFile, 'utf8') : undefined
  const [seen, plain] = await Promise.all([prevFile.endsWith('.txt') ? inked(sketch, config.inkStyle) : decode(fs.readFileSync(prevFile)), sketch && inked(sketch, 'flat')])
  const strip = crop(seen, H - stripHeight, stripHeight), clear = plain ? crop(plain, H - stripHeight, stripHeight) : strip
  save(path.join(dir, 'strip.png'), strip)
  strip.rgb.copy(blank.rgb, 0)
  saveBoth(path.join(dir, 'v0'), blank)
  save(path.join(dir, 'strip-plain.png'), clear)
  const { ground, found } = plain ? { found: sketchHandoffs(clear) } : handoffs(clear, stripHeight - 1, stripHeight >> 1)
  const heading = l => (l === null ? 'heading as the strip shows' : l > 0.12 ? `heading right, ${Math.round(l * 100)}px per 100px down` : l < -0.12 ? `heading left, ${Math.round(-l * 100)}px per 100px down` : 'heading straight down')
  // In shorthand a line's start can be given outright: where it enters at the top of the strip, where it leaves, and its width square to its path.
  const start = p => {
    const mid = Math.round((p.from + p.to) / 2), name = nameOf(p.colour)
    if (p.top) return `a ${name} BLOCK, ${p.to - p.from}px wide: left side M${p.top[0]} 0L${p.from} ${stripHeight}, right side M${p.top[1]} 0L${p.to} ${stripHeight}` +
      (p.inside.length ? `; inside it ${p.inside.map(q => `${nameOf(q.colour)} from x ${q.from} to ${q.to}`).join(', ')}` : '')
    if (p.lean === null) return `${name}, ${p.to - p.from}px across, passes through ${mid} ${stripHeight}; take its direction from the strip`
    return `${name}, ${Math.round((p.to - p.from) / Math.hypot(1, p.lean))}px wide, starts M${Math.round(mid - p.lean * stripHeight)} 0L${mid} ${stripHeight}`
  }
  if (plain) fs.writeFileSync(path.join(dir, 'edges.txt'), found.map((p, i) => `${i + 1}. ${start(p)}`).join('\n'))
  else fs.writeFileSync(path.join(dir, 'edges.txt'), `Paper colour: ${ground}\n` + found.map((p, i) => `${i + 1}. x ${p.from} to ${p.to}, ${p.to - p.from}px wide, ${p.colour}, ${heading(p.lean)}`).join('\n'))
  fs.writeFileSync(path.join(dir, 'handoffs.json'), JSON.stringify(found))
  return { ok: true }
}

async function shoot(html) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'conga-'))
  const chrome = spawn(findChrome(), ['--headless=new', '--remote-debugging-pipe', '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars', '--mute-audio', '--disable-extensions', '--disable-background-networking', '--disable-component-update', '--disable-sync',
    // Three locks on the network, beside the page policy and the request block below.
    '--host-resolver-rules=MAP * ~NOTFOUND', '--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=<-loopback>', '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
    `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], detached: true })
  const kill = () => { try { process.kill(-chrome.pid, 'SIGKILL') } catch {} }
  process.on('exit', kill)
  let id = 0, session, buffer = '', blocked = 0, timer
  const waiting = new Map(), faults = []
  let loaded; const load = new Promise(r => (loaded = r))
  const send = (method, params = {}) => new Promise((resolve, reject) => { waiting.set(++id, { resolve, reject }); chrome.stdio[3].write(JSON.stringify({ id, method, params, ...(session && { sessionId: session }) }) + '\0') })
  const PAGE = 'http://conga.invalid/'
  chrome.stdio[3].on('error', () => {})
  chrome.stdio[4].on('data', d => {
    buffer += d; const parts = buffer.split('\0'); buffer = parts.pop()
    for (const part of parts) {
      const m = JSON.parse(part)
      if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w?.reject(new Error(m.error.message)) : w?.resolve(m.result) }
      else if (m.method === 'Page.loadEventFired') loaded()
      else if (m.method === 'Runtime.exceptionThrown') { const x = m.params.exceptionDetails; faults.push(`${x.exception?.description?.split('\n')[0] ?? x.text} (line ${x.lineNumber + 1})`) }
      else if (m.method === 'Fetch.requestPaused') {
        const { requestId, request } = m.params
        if (request.url === PAGE && !served) {
          served = true
          send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [
            { name: 'Content-Type', value: 'text/html; charset=utf-8' },
            // No pictures at all: an attached photo has to be redrawn, it cannot be pasted in.
            { name: 'Content-Security-Policy', value: "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'" }],
            body: Buffer.from(html).toString('base64') }).catch(() => {})
        } else { blocked++; send('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }).catch(() => {}) }
      }
    }
  })
  let served = false
  let limit // stops the wait, and says why
  const died = new Promise((_, reject) => {
    limit = (ms, what) => { clearTimeout(timer); timer = setTimeout(() => reject(new Error(`${what} within ${ms / 1000} seconds.`)), ms) }
    limit(config.chromeStartMs, 'Chrome did not start')
    chrome.on('error', reject); chrome.on('exit', () => reject(new Error('Chrome stopped unexpectedly.')))
  })
  died.catch(() => {})
  try {
    return await Promise.race([died, (async () => {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
      session = (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId
      await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false })
      await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] })
      await send('Page.enable'); await send('Runtime.enable')
      limit(config.renderTimeoutMs, 'The page did not finish')
      await send('Page.navigate', { url: PAGE })
      await load
      await new Promise(r => setTimeout(r, config.settleMs)) // late frames
      const { data } = await send('Page.captureScreenshot', { format: 'png' })
      if (faults.length) throw new Error('The drawing code failed: ' + faults[0])
      return { png: Buffer.from(data, 'base64'), blocked }
    })()])
  } finally {
    clearTimeout(timer); kill()
    await new Promise(r => setTimeout(r, 50))
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 }) } catch {}
  }
}

async function render(page, dir, version) {
  const isSketch = page.endsWith('.txt'), written = fs.readFileSync(page, 'utf8'), html = isSketch ? inkPage(written, config.inkStyle) : mend(written)
  if (!isSketch && html !== written) fs.writeFileSync(page, html)
  const started = Date.now(), { png, blocked } = await shoot(html)
  const art = decode(png), chromeMs = Date.now() - started
  if (art.w !== W || art.h !== H) throw new Error(`The picture came out ${art.w}x${art.h}.`)
  if (art.rgb.every((v, i) => v === art.rgb[i % 3])) throw new Error('The page drew nothing.')
  save(path.join(dir, `v${version}-raw.png`), art)
  if (!fs.existsSync(path.join(dir, 'strip.png'))) // only the starter, made from starter.html, joins nothing
    return { ok: true, joinMatch: null, chromeMs, ...saveBoth(path.join(dir, `v${version}`), art), totalMs: Date.now() - started, blocked }
  const strip = decode(fs.readFileSync(path.join(dir, 'strip.png')))
  // How far the drawing's own top is from the strip it should repeat, before fading.
  let off = 0
  const n = strip.w * strip.h
  for (let i = 0; i < n; i++) { const d = Math.max(...[0, 1, 2].map(k => Math.abs(strip.rgb[i * 3 + k] - art.rgb[i * 3 + k]))); if (d > 40) off++ }
  // How many hand-offs the drawing picks up: its own paint, in that place and colour, just below the strip.
  const saved = path.join(dir, 'handoffs.json'), given = fs.existsSync(saved) ? JSON.parse(fs.readFileSync(saved, 'utf8')) : []
  const picked = given.filter(p => runs(art, strip.h + 6).some(r => r[0] < p.to + 12 && r[1] > p.from - 12 && far(r[2], p.colour) <= 60)).length
  // Fade from the strip into the drawing.
  for (let y = 0; y < strip.h; y++) { const t = (y + 0.5) / strip.h, a = t * t * (3 - 2 * t); for (let i = y * W * 3; i < (y + 1) * W * 3; i++) art.rgb[i] = Math.round(strip.rgb[i] * (1 - a) + art.rgb[i] * a) }
  const sizes = saveBoth(path.join(dir, `v${version}`), art), out = handoffs(art, H - 2, 50).found.length
  return { ok: true, joinMatch: +(1 - off / n).toFixed(3), chromeMs, totalMs: Date.now() - started, blocked, handoffs: isSketch ? { of: given.length } : { picked, of: given.length, out }, // ink hides the plain colours it is judged by
    ...sizes }
}

const [mode, a, b, c] = process.argv.slice(2)
let result
try { result = mode === 'prepare' ? await prepare(a, Number(b), c) : await render(a, b, c) } catch (error) { result = { ok: false, error: error.message } }
fs.writeSync(1, JSON.stringify(result) + '\n')
process.exit(0)
