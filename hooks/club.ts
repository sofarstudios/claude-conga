// The start screen: the website's disco room, as one picture, with bands over it that move and then the button. scripts/room makes them all.
import type { Cell } from './layout'
import { LETTERING, LETTERS } from './lettering'

/** The picture's own measures: the middle that must show, where the name ends, and the button. */
const ROOM = { width: 1190, height: 2200, middle: { width: 810, height: 560 }, nameEnd: 430, button: { width: 294, height: 66 } }

const n = (v: number) => String(Math.round(v * 10) / 10)

/** The moving bands, starter/room-<n>.svg: each is as big as the picture and draws only its own part of it. */
export const BANDS = 7

/** Fits the picture to a pane, in cells: the ball and the name whole if they can be, and the picture always to every edge. */
export function clubLayout(bodyColumns: number, bodyRows: number, cell: Cell) {
  const width = bodyColumns * cell.width, height = bodyRows * cell.height
  const k = Math.max(Math.min(width / ROOM.middle.width, height / ROOM.middle.height), width / ROOM.width, height / ROOM.height)
  // The button is halfway between the name and the bottom of the pane, but never on the name.
  const name = ROOM.nameEnd * k, tall = ROOM.button.height * k, top = Math.max(name + 12 * k, (name + height - tall) / 2)
  const columns = Math.ceil((ROOM.width * k) / cell.width)
  return {
    picture: { columns, rows: Math.ceil((ROOM.height * k) / cell.height), left: Math.round((bodyColumns - columns) / 2) },
    button: { width: Math.round(ROOM.button.width * k), height: Math.round(tall) },
    above: Math.round((top / cell.height) * 10) / 10,
    nameEnd: Math.ceil(name / cell.height),
  }
}

/** A box ruled by hand, `w` by `h` with room for the pen round it. `turn` gives another go of the same hand. */
function ruled(w: number, h: number, shake: number, turn: number) {
  const m = 5, q = h * 0.24, wave = (t: number) => Math.sin(t * 1.9 + turn) * 0.6 + Math.sin(t * 4.3 + turn * 2.7) * 0.4
  const points: string[] = []
  const side = (x: number, y: number, u: number, v: number) => {
    const long = Math.hypot(u - x, v - y), steps = Math.max(2, Math.round(long / 14))
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, s = wave(points.length * 0.8) * shake
      points.push(`${n(x + (u - x) * t - ((v - y) / long) * s)} ${n(y + (v - y) * t + ((u - x) / long) * s)}`)
    }
  }
  const corner = (x: number, y: number, from: number) => {
    for (let i = 1; i < 6; i++) { const a = from + (i / 6) * (Math.PI / 2); points.push(`${n(x + Math.cos(a) * q)} ${n(y + Math.sin(a) * q)}`) }
  }
  const l = m + q, right = w - l, low = h - l
  side(l, m, right, m); corner(right, l, -Math.PI / 2); side(w - m, l, w - m, low); corner(right, low, 0)
  side(right, h - m, l, h - m); corner(l, low, Math.PI / 2); side(m, low, m, l); corner(l, l, Math.PI)
  return `M${points.join('L')}Z`
}

/** Words in the game's own capitals; nothing when a letter has no outline, as in a name in another script. */
function lettered(text: string) {
  const whole = LETTERING[text]
  if (whole) return { width: whole.width, high: whole.high, body: `<path d="${whole.d}"/>` }
  let x = 0, body = ''
  for (const one of text.toUpperCase().normalize('NFC')) {
    const letter = LETTERS[one] ?? LETTERS[one.normalize('NFD')[0]!]
    if (!letter) return
    if (letter[1]) body += `<path transform="translate(${x})" d="${letter[1]}"/>`
    x += letter[0]
  }
  return { width: Math.max(1, x - 30), high: LETTERING['Get In Line']!.high, body }
}

type Look = { fill: string; edge: string; ink: string; isLoading?: boolean }

/** The name field: an empty box in the button's own hand and lettering. `isHint` is the grey text before anyone clicks in it. */
export const clubField = (text: string, isHint: boolean, width: number, height: number) =>
  drawnBox(text, width, height, { fill: '#0a0714', edge: '#fff', ink: isHint ? '#a9a3bd' : '#fff' })

/** The button: solid, with no line round it. `pressed` turns it inside out for a blink, `loading` has dots after the words, `off` is dull and cannot be pressed. */
export function clubButton(text: string, width: number, height: number, state: 'rest' | 'pressed' | 'loading' | 'off', { orange, dull, dullInk }: { orange: string; dull: string; dullInk: string }) {
  const fill = state === 'off' ? dull : state === 'pressed' ? '#fff' : orange
  return drawnBox(text, width, height, { fill, edge: fill, ink: state === 'off' ? dullInk : state === 'pressed' ? orange : '#fff', isLoading: state === 'loading' })
}

/** A box ruled by hand, like the website's: drawn three times over and shown in turn, so the hand seems alive. */
function drawnBox(text: string, width: number, height: number, { fill, edge, ink, isLoading }: Look) {
  const made = lettered(text), wide = made ? made.width / made.high : text.length * 0.95 // how wide the words are for each unit of height
  const high = Math.min(height * 0.27, (width * (text.length > 11 ? 0.84 : 0.7)) / wide), y = (height - high) / 2
  const x = width / 2 - (isLoading ? high * 0.85 : 0), end = x + (wide * high) / 2
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" stroke-linejoin="round"><style>`
    + '.f{visibility:hidden;animation:f .9s step-end infinite}.f1{animation-delay:-.6s}.f2{animation-delay:-.3s}@keyframes f{0%{visibility:visible}33.33%{visibility:hidden}}'
    + '.d{animation:d 1.4s step-end infinite}@keyframes d{0%{opacity:.25}25%{opacity:1}}.d1{animation-name:e}@keyframes e{0%{opacity:.25}50%{opacity:1}}.d2{animation-name:g}@keyframes g{0%{opacity:.25}75%{opacity:1}}'
    + '@media(prefers-reduced-motion:reduce){.f{animation:none}.f0{visibility:visible}}</style>'
    + [0, 1, 2].map(i => `<g class="f f${i}"><path d="${ruled(width, height, 1, 1 + i * 2.3)}" fill="${fill}" stroke="${edge}" stroke-width="3"/><path d="${ruled(width, height, 2.2, 4 + i * 1.7)}" fill="none" stroke="${edge}" stroke-opacity=".7" stroke-width="1.2"/></g>`).join('')
    // Words with no outlines made are set in the player's own font.
    + (made ? `<g transform="translate(${n(x - (wide * high) / 2)} ${n(y)}) scale(${(high / made.high).toFixed(4)})" fill="${ink}">${made.body}</g>`
      : `<text x="${n(x)}" y="${n(y + high)}" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="${n(high * 1.4)}" fill="${ink}">${text.toUpperCase().replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`)
    + (isLoading ? [0, 1, 2].map(i => `<circle class="d d${i}" cx="${n(end + high * (0.55 + i * 0.48))}" cy="${n(y + high * 0.94)}" r="${n(high * 0.1)}" fill="${ink}"/>`).join('') : '') + '</svg>'
}

/** Words where the button would be, plain, so that nobody tries to press them. A dark edge keeps them clear of the lights. */
export function clubWords(text: string, width: number, height: number) {
  const size = Math.max(14, Math.min(24, height * 0.4, (width * 0.9) / (text.length * 0.55)))
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><text x="${n(width / 2)}" y="${n(height / 2 + size * 0.35)}" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="600" font-size="${n(size)}" fill="#fff" stroke="#1a1430" stroke-width="6" stroke-linejoin="round" paint-order="stroke">${text}</text></svg>`
}
