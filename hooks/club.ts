// The start screen: the website's disco room, as one picture, with bands over it that move and then the button. They are made by the maker's tools, not here.
import type { Cell } from './layout'
import { LETTERING, LETTERS } from './lettering'

/** The picture's own measures: the middle that must show, where the ball ends, where the name ends when there is no room to spare, and the button. */
const ROOM = { width: 1190, height: 2200, middle: { width: 810, height: 660 }, ballEnd: 318, nameEnd: 468, button: { width: 294, height: 66 } }
/** The name's two words, starter/name-1.svg and name-2.svg, one over the other: the letters' place in each, the gap between, and how thick the white line round them is. */
const NAME = { width: 640, height: 140, top: 14, tall: 110, gap: 20, pen: 2 }

const n = (v: number) => String(Math.round(v * 10) / 10)

/** The moving bands, starter/room-<n>.svg: each is as big as the picture and draws only its own part of it. */
export const BANDS = 7

/** Fits the picture to a pane, in cells: the ball and the name whole if they can be, and the picture always to every edge. */
export function clubLayout(bodyColumns: number, bodyRows: number, cell: Cell) {
  const width = bodyColumns * cell.width, height = bodyRows * cell.height
  const k = Math.max(Math.min(width / ROOM.middle.width, height / ROOM.middle.height), width / ROOM.width, height / ROOM.height)
  // The button is in the lower half of what the ball leaves, but never on the name.
  const ball = ROOM.ballEnd * k, name = ROOM.nameEnd * k, tall = ROOM.button.height * k, top = Math.max(name + 12 * k, (ball + 112 * k + height - tall) / 2)
  // The name is halfway between the ball and the button, but clear of what stands above the button: a field, or how many are ahead.
  // It is as big as that leaves room for.
  const low = Math.max(name, top - 3 * cell.height - 12 * k), block = NAME.tall * 2 + NAME.gap, z = Math.min(k, (low - ball - 14 * k) / block)
  const letters = Math.min((ball + top - block * z) / 2, low - block * z)
  const columns = Math.ceil((ROOM.width * k) / cell.width)
  return {
    picture: { columns, rows: Math.ceil((ROOM.height * k) / cell.height), left: Math.round((bodyColumns - columns) / 2) },
    button: { width: Math.round(ROOM.button.width * k), height: Math.round(tall) },
    pen: Math.max(1, Math.round(NAME.pen * z * 10) / 10), // the button and the field are drawn with the name's own pen
    above: Math.round((top / cell.height) * 10) / 10,
    name: { width: Math.round(NAME.width * z), height: Math.round(NAME.height * z), tops: [0, NAME.tall + NAME.gap].map(y => Math.round(((letters + (y - NAME.top) * z) / cell.height) * 10) / 10) },
    nameEnd: Math.ceil(((letters + block * z + 12 * k) / cell.height) * 10) / 10, // with a little air under it
  }
}

/** A box ruled by hand, `w` by `h` with room for the pen round it. `turn` gives another go of the same hand. */
function ruled(w: number, h: number, shake: number, turn: number) {
  const m = 5, q = h * 0.24, wave = (px: number) => Math.sin(px / 27 + turn) * 0.6 + Math.sin(px / 11 + turn * 2.7) * 0.4
  const points: string[] = []
  let drawn = 0 // how far the pen has come
  const side = (x: number, y: number, u: number, v: number) => {
    const long = Math.hypot(u - x, v - y), steps = Math.max(2, Math.round(long / 6))
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, s = wave(drawn + long * t) * shake * Math.sin(Math.PI * Math.min(1, 0.15 + Math.min(t, 1 - t) * 4) / 2)
      points.push(`${n(x + (u - x) * t - ((v - y) / long) * s)} ${n(y + (v - y) * t + ((u - x) / long) * s)}`)
    }
    drawn += long + q * 1.6
  }
  const corner = (x: number, y: number, from: number) => {
    for (let i = 1; i < 6; i++) { const a = from + (i / 6) * (Math.PI / 2); points.push(`${n(x + Math.cos(a) * q)} ${n(y + Math.sin(a) * q)}`) }
  }
  const l = m + q, right = w - l, low = h - l
  side(l, m, right, m); corner(right, l, -Math.PI / 2); side(w - m, l, w - m, low); corner(right, low, 0)
  side(right, h - m, l, h - m); corner(l, low, Math.PI / 2); side(m, low, m, l); corner(l, l, Math.PI)
  return `M${points.join('L')}Z`
}

/** How tall the words are in a box, and how much of its width they may take. */
const TALL = 0.27, WIDE = 0.84
/** Each letter's width, and the room there is for a name in the field, in the same units. All fields are of one shape, so this holds at any size. `other` is a letter in another script, set in the player's own font. */
const HIGH = LETTERING['Get In Line']!.high
export const NAME_FIT = { widths: Object.fromEntries(Object.entries(LETTERS).map(([k, [w]]) => [k, w])), other: HIGH * 1.4, room: (ROOM.button.width * WIDE * HIGH) / (ROOM.button.height * TALL) + 30 }
/** As much of a name as the field holds, as the letters are never made smaller to fit. */
export function fitName(text: string) {
  const all = [...text], wide = (t: string) => {
    const made = [...t.toUpperCase().normalize('NFC')].map(c => NAME_FIT.widths[c] ?? NAME_FIT.widths[c.normalize('NFD')[0]!])
    return made.includes(undefined) ? made.length * NAME_FIT.other : made.reduce<number>((sum, w) => sum + w!, 0)
  }
  while (wide(all.join('')) > NAME_FIT.room) all.pop()
  return all.join('')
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
  return { width: Math.max(1, x - 30), high: HIGH, body }
}

type Look = { pen: number; fill: string; edge: string; ink: string; isLoading?: boolean; isName?: boolean; hasBeam?: boolean }

/** The name field: an empty box in the button's own hand and lettering. `isHint` is the text before anyone clicks in it; from then on an I-beam blinks after the letters. */
export const clubField = (text: string, isHint: boolean, width: number, height: number, pen: number) =>
  drawnBox(text, width, height, { pen, fill: '#0a0714', edge: '#fff', ink: isHint ? '#5c5c5c' : '#fff', isName: true, hasBeam: !isHint })

/** The button: solid, with the website's white pen line round it. `loading` has dots after the words. */
export function clubButton(text: string, width: number, height: number, state: 'rest' | 'loading', { orange }: { orange: string }, pen: number) {
  return drawnBox(text, width, height, { pen, fill: orange, edge: '#fff', ink: '#fff', isLoading: state === 'loading' })
}

/** A box ruled by hand, like the website's: drawn three times over and shown in turn, so the hand seems alive. */
function drawnBox(text: string, width: number, height: number, { pen, fill, edge, ink, isLoading, isName, hasBeam }: Look) {
  const made = lettered(text), wide = made ? made.width / made.high : text.length * (isName ? 1.4 : 0.95) // how wide the words are for each unit of height
  const high = isName ? height * TALL : Math.min(height * TALL, (width * (text.length > 11 ? WIDE : 0.7)) / wide), y = (height - high) / 2
  const x = width / 2 - (isLoading ? high * 0.85 : 0), end = x + (wide * high) / 2
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" stroke-linejoin="round"><style>`
    + '.f{visibility:hidden;animation:f .9s step-end infinite}.f1{animation-delay:-.6s}.f2{animation-delay:-.3s}@keyframes f{0%{visibility:visible}34%{visibility:hidden}}'
    + '.d{animation:d 1.4s step-end infinite}@keyframes d{0%{opacity:.25}25%{opacity:1}}.d1{animation-name:e}@keyframes e{0%{opacity:.25}50%{opacity:1}}.d2{animation-name:g}@keyframes g{0%{opacity:.25}75%{opacity:1}}'
    + '.b{animation:b 1.06s step-end infinite}@keyframes b{0%{opacity:1}50%{opacity:0}}'
    + '@media(prefers-reduced-motion:reduce){.b{animation:none}.f{animation:none}.f0{visibility:visible}}</style>'
    // The box itself never blinks: only the pen lines round it take turns, each staying a moment into the next one's.
    + `<path d="${ruled(width, height, 0, 1)}" fill="${fill}"/>`
    + [0, 1, 2].map(i => `<g class="f f${i}"><path d="${ruled(width, height, 1, 1 + i * 2.3)}" fill="${fill}" stroke="${edge}" stroke-width="${pen}"/><path d="${ruled(width, height, 2.2, 4 + i * 1.7)}" fill="none" stroke="${edge}" stroke-opacity=".7" stroke-width="${n(pen * 0.45)}"/></g>`).join('')
    // Words with no outlines made are set in the player's own font.
    + (made ? `<g transform="translate(${n(x - (wide * high) / 2)} ${n(y)}) scale(${(high / made.high).toFixed(4)})" fill="${ink}">${made.body}</g>`
      : `<text x="${n(x)}" y="${n(y + high)}" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="${n(high * 1.4)}" fill="${ink}">${text.toUpperCase().replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`)
    + (isLoading ? [0, 1, 2].map(i => `<circle class="d d${i}" cx="${n(end + high * (0.55 + i * 0.48))}" cy="${n(y + high * 0.94)}" r="${n(high * 0.1)}" fill="${ink}"/>`).join('') : '')
    + (hasBeam ? `<rect class="b" x="${n(text ? end + high * 0.2 : x - 1)}" y="${n(y - high * 0.3)}" width="${n(Math.max(2, high * 0.12))}" height="${n(high * 1.6)}" rx="1" fill="${ink}"/>` : '') + '</svg>'
}

/** Words where the button would be, plain, so that nobody tries to press them. A dark edge keeps them clear of the lights. */
export function clubWords(text: string, width: number, height: number) {
  const size = Math.max(14, Math.min(24, height * 0.4, (width * 0.9) / (text.length * 0.55)))
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><text x="${n(width / 2)}" y="${n(height / 2 + size * 0.35)}" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="600" font-size="${n(size)}" fill="#fff" stroke="#1a1430" stroke-width="6" stroke-linejoin="round" paint-order="stroke">${text}</text></svg>`
}
