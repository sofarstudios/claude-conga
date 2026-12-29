// How the sound tool looks: the sky with the tune in it, the dancer on the roof, the rounds and the pads. All in pixels of the panel; the picture in the sky is in dots of 2, 3 or 4 of them.
// What moves is animated inside the pictures, from where the music is as they are made (`at`, in ms), so nothing is drawn anew while it plays.
import { config } from '../config'
import { LANES, PITCHES, type Note } from './groove'
import { SIGNS, sign } from './signs'

const TILES = LANES.map(lane => lane.c) // the floor glows in the lanes' colours
const SKY = '#352879', CLAY = '#1f1645', EARTH = '#130d29', PAD = '#2c2156', INK = '#fff1d6', DARK = '#1a1138'
const LOOP = 8, clamp = (low: number, v: number, high: number) => Math.max(low, Math.min(v, high)), n = (v: number) => String(Math.round(v * 100) / 100)
type Box = { x: number; y: number; w: number; h: number }

/** Where everything is in a panel this big. In a low one the sky gives way first, then the pads. */
export function toolLayout(width: number, height: number) {
  const slim = width <= 600, side = slim ? 12 : 16, left = Math.max(0, (width - 1240) / 2) + side, wide = width - 2 * left
  const band = slim ? 52 : 82, top = slim ? 10 : 20, foot = slim ? 12 : 28, tall = slim ? 0 : 64
  const four = (4 - 1) * (slim ? 4 : 8), toneRows = slim || width <= 1000 ? 2 : 1, toneCols = 8 / toneRows, toneGap = slim ? 4 : 6
  let row = slim ? 32 : 0, gap = slim ? 8 : 12, toneHigh = slim ? 28 : 38, sky = slim ? clamp(154, height * 0.225, 214) : 316
  const rest = () => top + foot + 6 * (row + (slim ? 4 : 0)) + 5 * gap + (slim ? 4 : 12) + toneRows * toneHigh + (toneRows - 1) * toneGap
  let pad = slim ? clamp(30, (height - sky - band - rest()) / 6, 56) : tall
  const over = () => sky + band + rest() + 6 * pad - height
  if (over() > 0) sky = Math.max(slim ? 130 : 200, sky - over())
  if (over() > 0) { const k = Math.max(0.55, 1 - over() / (6 * (row + pad) + 5 * gap + toneRows * toneHigh)); row *= k; pad *= k; gap *= k; toneHigh *= k }
  const head = slim ? wide : width <= 820 ? 190 : 210, padsLeft = slim ? left : left + head + 12, padsWide = slim ? wide : wide - head - 12, one = (padsWide - four) / 4, key = slim ? 38 : 44
  const lanes = LANES.map((_, i) => {
    const y = sky + band + top + i * ((slim ? row + 4 : 0) + pad + gap), headHigh = slim ? row : pad
    return {
      name: { x: left, y: y + headHigh / 2 },
      mute: { x: left + head - 2 * key - 6, y: slim ? y : y + (pad - 44) / 2, w: key, h: slim ? row : 44 }, solo: { x: left + head - key, y: slim ? y : y + (pad - 44) / 2, w: key, h: slim ? row : 44 },
      pads: [0, 1, 2, 3].map(j => ({ x: padsLeft + j * (one + (slim ? 4 : 8)), y: y + (slim ? row + 4 : 0), w: one, h: pad })),
    }
  })
  const toneTop = lanes[5]!.pads[0]!.y + pad + (slim ? 4 : 12), toneWide = (padsWide - (toneCols - 1) * toneGap) / toneCols, roundGap = slim ? 4 : 6, roundWide = (wide - 5 * roundGap) / 6
  const dot = slim ? 2 : width < 700 ? 3 : 4, W = Math.max(1, Math.round(width / dot)), H = Math.round(sky / dot)
  const button = slim ? { w: 40, h: 40, gap: 6, top: 10, svg: [18, 29] } : { w: 56, h: 52, gap: 8, top: 16, svg: [24, 38] }
  const corner = (i: number): Box => ({ x: width - side - (i + 1) * button.w - i * button.gap, y: button.top, w: button.w, h: button.h })
  // The title gives way to the buttons in a very narrow panel.
  const indent = slim ? 60 : width < 700 ? 96 : 136, size = Math.min(slim ? clamp(18, width * 0.08, 32) : clamp(42, width * 0.054, 60), (corner(2).x - left - indent - 8) / (86 * 3 / 56)), lineHigh = slim ? 40 : 52, bottom = (slim ? 13 : width < 700 ? 24 : 27) + lineHigh
  return {
    width, height, slim, sky, band, dot, W, H, lanes, play: corner(0), dice: corner(1), close: corner(2), icon: button.svg, corner: slim ? 10 : 12,
    title: { x: left + indent, y: bottom - lineHigh / 2, size, bottom, right: left + indent + size * 86 * 3 / 56, left },
    rounds: [0, 1, 2, 3, 4, 5].map(i => ({ x: left + i * (roundWide + roundGap), y: sky + (slim ? 8 : 14) - 1, w: roundWide, h: slim ? 36 : 52 })),
    tones: Array.from({ length: 8 }, (_, i) => ({ x: padsLeft + (i % toneCols) * (toneWide + toneGap), y: toneTop + Math.floor(i / toneCols) * (toneHigh + toneGap), w: toneWide, h: toneHigh })),
    drop: { x: width - side - (slim ? 92 : 120), y: sky - (slim ? 4 : 8) - (slim ? 32 : 44), w: slim ? 92 : 120, h: slim ? 32 : 44 },
    text: { pad: slim ? clamp(11, width * 0.035, 13) : width <= 820 ? 14 : 16, inset: slim ? 6 : width <= 820 ? 8 : 12, tone: slim ? 12 : 14, round: slim ? 17 : 22 },
  }
}
export type ToolLayout = ReturnType<typeof toolLayout>

/** The ground the picture stands on, in dots, and where a pitch and a step are. */
export function grid({ W, H, slim, dot }: ToolLayout) {
  const gy = H - (slim ? 11 : 13), m = slim ? 6 : 9, top = Math.round((slim ? 52 : 68) / dot)
  return { gy, m, uw: (W - 2 * m) / 64, y: (pitch: number) => gy - 15 - ((pitch - 62) / 25) * (gy - top - 19) }
}
const svg = (w: number, h: number, inside: string, box = `0 0 ${n(w)} ${n(h)}`, more = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="${n(w)}" height="${n(h)}" viewBox="${box}"${more}>${inside}</svg>`
const dots = (l: ToolLayout, inside: string) => svg(l.width, l.sky, inside, `0 0 ${l.W} ${l.H}`, ' preserveAspectRatio="none" shape-rendering="crispEdges"')
const r = Math.round
/** Boxes of one colour. */
class Paint {
  #by = new Map<string, string>()
  box(colour: string, x: number, y: number, w: number, h: number) { this.#by.set(colour, `${this.#by.get(colour) ?? ''}M${r(x)} ${r(y)}h${r(w)}v${r(h)}h-${r(w)}z`) }
  toString() { return [...this.#by].map(([colour, d]) => `<path fill="${colour}" d="${d}"/>`).join('') }
}

/** The same numbers every time, so that the stars and the houses stay where they are. */
function luck(seed: number) { let v = seed; return () => (v = v * 16807 % 2147483647) / 2147483647 }
const CITY = (() => {
  const next = luck(11), out: { x: number; w: number; h: number; c: string; lit: number[][] }[] = []
  for (const [low, high, c, share] of [[8, 19, '#43348c', 0.1], [4, 11, '#2a1e60', 0.16]] as const) for (let x = -3; x < 760;) {
    const w = 6 + Math.floor(next() * 9), h = low + Math.floor(next() * (high - low)), lit: number[][] = []
    for (let i = 2; i < w - 2; i += 2) for (let j = 2; j < h - 1; j += 2) if (next() < share) lit.push([i, j])
    out.push({ x, w, h, c, lit }); x += w + (next() < 0.3 ? 2 : 0)
  }
  return out
})()
const STARS = (() => {
  const next = luck(7), out: [number, number, string][] = [], put = (a: number, b: number) => { if (a > 0 && a < 1 && b > 0 && b < 1) out.push([a, b, next() < 0.3 ? '#6a5db4' : '#51449f']) }
  for (const [a, b] of [[0.08, 0.62], [0.27, 0.38], [0.45, 0.16], [0.6, 0.5], [0.76, 0.2], [0.92, 0.55]] as const) {
    let x = a, y = b, turn = next() * 6.3
    for (let i = 4 + Math.floor(next() * 3); i--;) { put(x, y); turn += (next() - 0.5) * 2.4; const d = 0.018 + next() * 0.03; x += Math.cos(turn) * d; y += Math.sin(turn) * d * 3 }
  }
  for (let i = 0; i < 14; i++) put(next(), next())
  return out
})()

const lettered = (word: string, x: number, mid: number, size: number, colour: string) => `<path fill="${colour}" shape-rendering="geometricPrecision" transform="translate(${n(x)} ${n(mid + size * 0.2675 - size * 30 / 56)}) scale(${Math.round(size * 3 / 56 * 1e4) / 1e4})" d="${SIGNS[word]![1]}"/>`
/** The floor in perspective, row by row of dots: each tile of a row is `k`. */
function floorRows(l: ToolLayout) {
  const { gy } = grid(l), high = l.H - gy, a = Math.ceil(high * 0.2), b = Math.ceil(high * 0.52), out: { j: number; row: number; wide: number }[] = []
  for (let j = 1; j < high; j++) if (j !== a && j !== b) out.push({ j: j + gy, row: j < high * 0.2 ? 0 : j < high * 0.52 ? 1 : 2, wide: 14 * (1 + j * 0.055) })
  return out
}
/** The part of a row that tile `k` takes, without the dark line at its left. */
const tile = (l: ToolLayout, wide: number, k: number) => { const from = Math.max(0, Math.ceil(l.W / 2 + k * wide)), to = Math.min(l.W, Math.ceil(l.W / 2 + (k + 1) * wide)); return { x: from + 1, w: to - from - 1 } }
const tiles = (l: ToolLayout, wide: number) => Array.from({ length: Math.ceil(l.W / wide) + 2 }, (_, i) => i + Math.floor(-l.W / 2 / wide))

/** All that never changes: the sky, the city, the floor unlit, the title and the lanes' names. */
export function backdrop(l: ToolLayout) {
  const paint = new Paint(), { gy } = grid(l), ball = ballAt(l), clearX = l.title.right / l.dot + 4, clearY = l.title.bottom / l.dot + 2 // no stars behind the ball or the title
  paint.box(SKY, 0, 0, l.W, l.H)
  for (const [a, b, c] of STARS) { const x = a * l.W, y = b * l.H * 0.72; if (x > clearX || y > clearY) paint.box(c, x, y, 1, 1) }
  let picture = String(paint)
  for (const { x, w, h, c, lit } of CITY) if (x < l.W) { const house = new Paint(); house.box(c, x, gy - h, w, h); for (const [i, j] of lit) house.box('#7365b8', x + i!, gy - h + j!, 1, 1); picture += house }
  const floor = new Paint()
  floor.box('#1a1240', 0, gy, l.W, l.H - gy)
  for (const { j, row, wide } of floorRows(l)) for (const k of tiles(l, wide)) { const { x, w } = tile(l, wide, k); if (w > 0) floor.box((k + row) % 2 ? '#30256a' : '#3a2d7c', x, j, w, 1) }
  floor.box('#9c8fd0', ball.x, 0, 1, ball.y - 9); floor.box('#6a5bb0', ball.x - 1, ball.y - 10, 3, 2)
  return svg(l.width, l.height, `<rect width="100%" height="100%" fill="${EARTH}"/><rect y="${n(l.sky - 1)}" width="100%" height="${l.band}" fill="${CLAY}"/>`
    + dots(l, picture + floor) + lettered('Claude Conga', l.title.x, l.title.y, l.title.size, INK)
    + l.lanes.map(({ name }, i) => lettered(LANES[i]!.n, name.x, name.y, l.slim ? 24 : 30, LANES[i]!.c)).join(''))
}

const ballAt = (l: ToolLayout) => ({ x: r(l.title.left / l.dot) + 10, y: r(l.title.y / l.dot - 0.5) })
/** One of `count` pictures shown in turn, `each` seconds long: this is the `i`th, and the music is `at` seconds in. */
const turn = (inside: string, i: number, count: number, each: number, at: number) => `<g class="t${count}" style="animation-delay:${(i * each - (at % (count * each)) - count * each).toFixed(3)}s">${inside}</g>`
const turns = (count: number, each: number) => `.t${count}{visibility:hidden;animation:t${count} ${n(count * each)}s step-end infinite}@keyframes t${count}{0%{visibility:visible}${(100 / count).toFixed(4)}%{visibility:hidden}}`

/** The disco ball: mirror tiles that turn on the eighth notes, every other one in a lane's colour. */
export function ball(l: ToolLayout, at: number | undefined) {
  const R = 9, face = (spin: number) => {
    const paint = new Paint()
    for (let j = -R; j <= R; j++) {
      const w = r(Math.sqrt(R * R - j * j + 3)); let from = -w, was = ''
      for (let i = -w; i <= w + 1; i++) {
        const u = Math.floor((Math.asin(Math.max(-1, Math.min(1, i / (w + 0.5)))) / Math.PI + 0.5) * 8), k = u + spin + Math.floor((j + R) / 3) * 3, lit = -i - j
        const c = i > w ? '' : (j + R) % 3 === 2 ? '#43358a' : k % 2 ? lit < -6 ? SHADED[(k >> 1) % 6]! : TILES[(k >> 1) % 6]! : k % 12 === 0 ? '#fff' : lit > 5 ? '#d9d0f7' : lit > -5 ? '#9c8fd0' : '#6a5bb0'
        if (c === was) continue
        if (was) paint.box(was, from + R + 1, j + R, i - from, 1)
        from = i; was = c
      }
    }
    return String(paint)
  }
  const size = (2 * R + 3) * l.dot, inside = at === undefined ? face(0) : `<style>${turns(12, 0.25)}</style>${Array.from({ length: 12 }, (_, i) => turn(face(i), i, 12, 0.25, at / 1000)).join('')}`, { x, y } = ballAt(l)
  return { source: svg(size, size, inside, `0 0 ${2 * R + 3} ${2 * R + 3}`, ' shape-rendering="crispEdges"'), size, x: (x - R - 1) * l.dot, y: (y - R) * l.dot }
}
/** A lane's colour with the ball's shade over it. */
const SHADED = TILES.map(c => '#' + [1, 3, 5].map((at, i) => Math.round(parseInt(c.slice(at, at + 2), 16) * 0.7 + [26, 18, 64][i]! * 0.3).toString(16).padStart(2, '0')).join(''))

const SCALE = [0, 2, 3, 5, 7, 8, 10], KEY = Array.from({ length: 61 }, (_, i) => 36 + i).filter(m => SCALE.includes(m % 12))
/** The tune as blocks in the sky, white while they sound. `picked` has a white edge, `ghost` is where a click would put one. */
export function tunePicture(l: ToolLayout, tune: Note[], { picked, ghost, isFaint, at }: { picked?: number; ghost?: number[]; isFaint: boolean; at: number | undefined }) {
  const { m, uw, y } = grid(l), long = new Set<number>()
  let inside = ''
  tune.forEach(([step, pitch, length, ...chord], i) => {
    const a = m + step! * uw, w = Math.max(2, length! * uw - 1), rest = new Paint(), hot = new Paint(), foot = new Paint()
    for (const down of chord) { const under = KEY[KEY.indexOf(pitch!) + down]; if (under) { rest.box('#8d7bcb', a, y(under) + 1, w, 2); hot.box('#fff', a, y(under) + 1, w, 2) } }
    if (picked === i) rest.box('#fff', a - 1, y(pitch!) - 1, w + 2, 6)
    rest.box(LANES[5]!.c, a, y(pitch!), w, 3); hot.box('#fff', a, y(pitch!), w, 3); foot.box('#8d7bcb', a, r(y(pitch!)) + 3, w, 1)
    long.add(length!)
    const when = at === undefined ? '' : `style="animation-delay:${(step! / 8 - at / 1000 - LOOP).toFixed(3)}s"`
    inside += at === undefined ? `${rest}${foot}` : `${rest}<g class="f${length}" ${when}>${foot}</g><g class="h h${length}" ${when}>${hot}</g>`
  })
  const style = at === undefined ? '' : `<style>.h{visibility:hidden}${[...long].map(k => { const end = (k / 64 * 100).toFixed(4); return `.h${k}{animation:h${k} ${LOOP}s step-end infinite}.f${k}{animation:f${k} ${LOOP}s step-end infinite}@keyframes h${k}{0%{visibility:visible}${end}%{visibility:hidden}}@keyframes f${k}{0%{visibility:hidden}${end}%{visibility:visible}}` }).join('')}</style>`
  const mark = new Paint()
  if (ghost) mark.box(INK, m + ghost[0]! * uw, y(ghost[1]!), Math.max(2, 2 * uw - 1), 4)
  return dots(l, `${style}<g opacity="${isFaint ? 0.35 : 1}">${inside}</g><g opacity=".45">${mark}</g>`)
}

/** The lights in the floor, which change on every beat, and the dancer, who goes along with the tune and hops on the beat. `at` is where the music is, or where it stopped. */
export function floorPicture(l: ToolLayout, at: number, isMoving: boolean, isStill: boolean) {
  const { gy, m, uw } = grid(l), rows = floorRows(l), sec = at / 1000, placeOf = (step: number) => clamp(1, r(m + step * uw - 7), l.W - 17)
  const lights = (beat: number) => { const paint = new Paint(); for (const { j, row, wide } of rows) for (const k of tiles(l, wide)) { const { x, w } = tile(l, wide, k); if (w > 0 && Math.abs(k * 7 + row * 5 + beat * 3) % 11 < 3) paint.box(TILES[Math.abs(k * 5 + row * 2 + beat) % 6]!, x, j, w, 1) } return `<g opacity=".7">${paint}</g>` }
  const own = (step: number) => { const paint = new Paint(), beat = isStill || !isMoving ? 0 : step >> 2; for (const { j, row, wide } of rows) if (row === 1) { const k = Math.floor((placeOf(step) + 8 - l.W / 2) / wide), { x, w } = tile(l, wide, k); paint.box(TILES[Math.abs(k * 5 + 2 + beat) % 6]!, x, j, w, 1) } return String(paint) }
  const dancer = (foot: number, hop: number, isUp: boolean) => {
    const y = gy - 8 - hop, body = '#d97757', paint = new Paint(), eyes = new Paint()
    paint.box(body, 2, y, 12, 8); for (const x of [4, 11]) eyes.box(DARK, x, y + 2, 1, 2)
    paint.box(body, 0, y + (isUp && !foot ? 1 : 4), 2, 2); paint.box(body, 14, y + (isUp && foot ? 1 : 4), 2, 2)
    for (const [x, side] of [[3, 0], [5, 1], [10, 0], [12, 1]] as const) paint.box(body, x, y + 8, 1, isUp && hop && side === foot ? 1 : 2 + hop)
    return `${paint}${eyes}`
  }
  const shadow = `<path opacity=".45" fill="#0d0820" d="M2 ${gy + 2}h12v1h-12z"/>`
  if (!isMoving) { const step = Math.floor(at / 125) % 64; return dots(l, `${lights(0)}${own(step)}<g transform="translate(${placeOf(step)})">${shadow}${dancer(0, 0, false)}</g>`) }
  const walk = `.w{animation:w ${LOOP}s step-end infinite;animation-delay:${(-sec - LOOP).toFixed(3)}s}@keyframes w{${Array.from({ length: 64 }, (_, i) => `${(i / 64 * 100).toFixed(4)}%{transform:translateX(${placeOf(i)}px)}`).join('')}}`
  return dots(l, `<style>${walk}${turns(16, 0.5)}${turns(64, 0.125)}${turns(4, 0.25)}</style>`
    + (isStill ? lights(0) : Array.from({ length: 16 }, (_, i) => turn(lights(i), i, 16, 0.5, sec)).join(''))
    + Array.from({ length: 64 }, (_, i) => turn(own(i), i, 64, 0.125, sec)).join('')
    + `<g class="w">${shadow}${isStill ? dancer(0, 0, false) : [dancer(0, 1, true), dancer(0, 0, true), dancer(1, 1, true), dancer(1, 0, true)].map((inside, i) => turn(inside, i, 4, 0.25, sec)).join('')}</g>`)
}

// ---------- where a pointer is in the sky, in the panel's pixels
export function noteAt(l: ToolLayout, tune: Note[], px: number, py: number) { // the nearest block within reach of a fingertip
  const g = grid(l), X = px / l.dot, Y = py / l.dot; let best = -1, near = 14 / l.dot
  tune.forEach(([at, pitch, length], i) => { const a = g.m + at! * g.uw, w = Math.max(2, length! * g.uw - 1), y = g.y(pitch!) + 2, d = Math.hypot(Math.max(a - X, 0, X - a - w), Math.max(0, Math.abs(Y - y) - 2)); if (d < near) { near = d; best = i } })
  return best
}
export function spotAt(l: ToolLayout, px: number, py: number) { // the step and pitch there, if it is over the tune
  const g = grid(l), X = px / l.dot, Y = py / l.dot, at = Math.floor((X - g.m) / g.uw)
  if (at < 0 || at > 63 || Y < g.y(87) - 3 || Y > g.y(62) + 6) return undefined
  return [at, PITCHES.reduce((a, m) => Math.abs(g.y(m) + 2 - Y) < Math.abs(g.y(a) + 2 - Y) ? m : a)]
}

// ---------- what is pressed
const WAIT = '<style>svg{animation:w .5s steps(2) infinite}@keyframes w{50%{opacity:.55}}@media(prefers-reduced-motion:reduce){svg{animation:none}}</style>'
const key = ({ w, h }: Box, fill: string, inside: string, more = '', corner = 4) => svg(w, h, `${more}<rect width="${n(w)}" height="${n(h)}" rx="${corner}" ${fill}/>${inside}`)
const solid = (colour: string) => `fill="${colour}"`, glass = 'fill="#000" fill-opacity=".45"'
/** `isWaiting` blinks until it is heard. */
export const roundKey = (l: ToolLayout, i: number, isOn: boolean, isWaiting: boolean) => key(l.rounds[i]!, solid(isOn ? INK : '#3d2e7d'), sign(String(i + 1), l.rounds[i]!.w / 2, l.rounds[i]!.h / 2 + l.text.round * 0.3425, l.text.round, isOn ? DARK : INK, true, true), isWaiting ? WAIT : '')
export const padKey = (l: ToolLayout, lane: number, i: number, name: string, isOn: boolean, isOff: boolean, isWaiting: boolean) => {
  const box = l.lanes[lane]!.pads[i]!, inside = `<rect width="${n(box.w)}" height="${n(box.h)}" rx="4" fill="${isOn ? LANES[lane]!.c : PAD}"/>${sign(name, l.text.inset, box.h / 2 + l.text.pad * 0.3425, l.text.pad, isOn ? DARK : INK, isOn)}`
  return svg(box.w, box.h, `${isWaiting ? WAIT : ''}<g opacity="${isOff ? 0.45 : 1}">${inside}</g>`)
}
export const toneKey = (l: ToolLayout, i: number, name: string, isOn: boolean, isOff: boolean) => {
  const box = l.tones[i]!
  return svg(box.w, box.h, `<g opacity="${isOff ? 0.45 : 1}"><rect width="${n(box.w)}" height="${n(box.h)}" rx="4" fill="${isOn ? LANES[5]!.c : PAD}"/>${sign(name, box.w / 2, box.h / 2 + l.text.tone * 0.3425, l.text.tone, isOn ? DARK : INK, isOn, true)}</g>`)
}
const icon = ({ w, h }: Box, size: number, box: number, inside: string) => `<svg x="${n((w - size) / 2)}" y="${n((h - size) / 2)}" width="${size}" height="${size}" viewBox="0 0 ${box} ${box}">${inside}</svg>`
const small = (box: Box, l: ToolLayout, colour: string, inside: string) => svg(box.w, box.h, icon(box, l.slim ? 18 : 19, 24, `<g fill="none" stroke="${colour}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inside}</g>`))
export const muteKey = (l: ToolLayout, lane: number, isOn: boolean) => { const c = isOn ? INK : '#54498c'; return small(l.lanes[lane]!.mute, l, c, `<path fill="${c}" d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="${isOn ? 'M16 9.5l5 5M21 9.5l-5 5' : 'M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.3a8 8 0 0 1 0 11.4'}"/>`) }
export const soloKey = (l: ToolLayout, lane: number, isOn: boolean) => { const c = isOn ? LANES[lane]!.c : '#54498c'; return small(l.lanes[lane]!.solo, l, c, `<path d="M4 16v-3a8 8 0 0 1 16 0v3"/><rect fill="${c}" x="3.5" y="14" width="4" height="6" rx="1.5"/><rect fill="${c}" x="16.5" y="14" width="4" height="6" rx="1.5"/>`) }
export const playKey = (l: ToolLayout, isPlaying: boolean) => key(l.play, glass, icon(l.play, l.icon[0]!, 24, `<path fill="${INK}" d="${isPlaying ? 'M5 3h5v18H5zM14 3h5v18h-5z' : 'M6 3l15 9-15 9z'}"/>`), '', l.corner)
/** A speaker whose two waves come and go in time while there is music, and are faint and still while there is none. */
const speaker = (colour: string, at?: number) => `<g fill="none" stroke="${colour}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path fill="${colour}" d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/>${['M15.5 9a4.2 4.2 0 0 1 0 6', 'M18.2 6.3a8 8 0 0 1 0 11.4'].map((d, i) => `<path class="v" ${at === undefined ? 'opacity=".4"' : `style="animation-delay:${((i * 90 - (at % 1000)) / 1000 - 1).toFixed(3)}s"`} d="${d}"/>`).join('')}</g>`
const WAVES = `<style>.v{animation:v ${60 / config.music.mix.bpm}s linear infinite}@keyframes v{0%{opacity:.3}10%{opacity:1}45%{opacity:.8}to{opacity:.3}}@media(prefers-reduced-motion:reduce){.v{animation:none}}</style>`
/** Opens the tool from the disco room, and looks like the buttons in it. `at` is where the music is, if there is any. */
export const soundKey = (l: ToolLayout, at?: number) => key(l.play, glass, icon(l.play, Math.round(l.icon[0]! * 1.3), 24, speaker(INK, at)), at === undefined ? '' : WAVES, l.corner)
/** The button in the bar over the chat box: as tall and as round as the app's own beside it, which would put a wide edge round a picture. In the app's black or white, strong while there is music, faint while there is none. */
export const BAR_KEY = { x: 0, y: 0, w: 38, h: 28 }
export const barSpeaker = (isOn: boolean) => key(BAR_KEY, 'fill="currentColor" fill-opacity=".07"', `<g opacity="${isOn ? 1 : 0.4}">${icon(BAR_KEY, 18, 24, speaker('currentColor').replaceAll(' opacity=".4"', ''))}</g>`, '<style>svg{color:#1f1e1d}@media(prefers-color-scheme:dark){svg{color:#faf9f5}}</style>', 8)
export const closeKey = (l: ToolLayout) => key(l.close, glass, icon(l.close, l.icon[0]!, 24, `<path fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" d="M5 5l14 14M19 5L5 19"/>`), '', l.corner)
export const dropKey = (l: ToolLayout) => key(l.drop, 'fill="#000" fill-opacity=".55"', sign('Delete note', l.drop.w / 2, l.drop.h / 2 + (l.slim ? 13 : 16) * 0.3425, l.slim ? 13 : 16, INK, false, true), '', 12)
const pips = (matrix: string, at: number[][]) => `<g transform="matrix(${matrix})">${at.map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".115"/>`).join('')}</g>`
const DICE = [['16,2.5 28,9 16,15.5 4,9', '#efe9ff', '12,6.5,-12,6.5,16,2.5', [[0.5, 0.5]]], ['4,10 16,16.5 16,29.5 4,23', '#c9b8ff', '12,6.5,0,13,4,10', [[0.27, 0.27], [0.5, 0.5], [0.73, 0.73]]], ['16,16.5 28,10 28,23 16,29.5', '#8d7bcb', '12,-6.5,0,13,16,16.5', [[0.27, 0.25], [0.27, 0.5], [0.27, 0.75], [0.73, 0.25], [0.73, 0.5], [0.73, 0.75]]]] as const
/** Each `roll` turns it over once more. */
export const diceKey = (l: ToolLayout, roll: number) => key(l.dice, glass, icon(l.dice, l.icon[1]!, 32, `<g class="${roll ? 'r' : ''}" style="transform-origin:16px 16px" fill="${DARK}" data-n="${roll}">${DICE.map(([points, c, matrix, at]) => `<polygon points="${points}" fill="${c}" stroke="${c}" stroke-width="1.6" stroke-linejoin="round"/>${pips(matrix, at as unknown as number[][])}`).join('')}</g>`),
  '<style>.r{animation:r .45s ease-out}@keyframes r{50%{transform:translateY(-4px) rotate(200deg) scale(.85)}to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.r{animation:none}}</style>', l.corner)
