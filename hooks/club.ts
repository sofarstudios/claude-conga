// The start screen: the website's disco room, as one picture, with bands over it that move and then the button. They are made by the maker's tools, not here.
import type { Cell } from './layout'
import { LETTERING, LETTERS, NAME_LETTERS } from './lettering'

/** The picture's own measures: the middle that must show, where the ball ends, where the name ends when there is no room to spare, and the button. */
const ROOM = { width: 1190, height: 2200, middle: { width: 810, height: 660 }, ballEnd: 318, nameEnd: 468, button: { width: 294, height: 66 } }
/** The name's two words, starter/name-1.svg and name-2.svg, one over the other: the letters' place in each, the gap between, and how thick the white line round them is. */
const NAME = { width: 640, height: 140, top: 14, tall: 110, gap: 20, pen: 2 }

const n = (v: number) => String(Math.round(v * 10) / 10)

/** The moving bands, starter/room-<n>.svg: each is as big as the picture and draws only its own part of it. */
export const BANDS = 7

/** Fits the picture to a pane, in cells: the ball and the name whole if they can be, and the picture always to every edge. */
export function clubLayout(bodyColumns: number, bodyRows: number, cell: Cell, hasHead = true): ReturnType<typeof layOut> {
  const made = layOut(bodyColumns, bodyRows, cell, hasHead)
  // A pane too short for the headline goes without, as the game's name comes first.
  return hasHead && made.name.width < made.button.width ? clubLayout(bodyColumns, bodyRows, cell, false) : made
}
function layOut(bodyColumns: number, bodyRows: number, cell: Cell, hasHead: boolean) {
  const width = bodyColumns * cell.width, height = bodyRows * cell.height
  const k = Math.max(Math.min(width / ROOM.middle.width, height / ROOM.middle.height), width / ROOM.width, height / ROOM.height)
  // Under the ball, top to bottom: the name, the headline, the field, the button, and room for the number under it.
  const ball = ROOM.ballEnd * k, tall = ROOM.button.height * k, gap = cell.height, head = hasHead ? 55 * k : 0
  const field = tall * FIELD_TALL + (hasHead ? head + 8 * k : 0), pair = field + gap + tall, block = NAME.tall * 2 + NAME.gap
  // The least there is under the ball, under the name and under the button. The name is as big as they leave room for; the number's room goes first.
  const air = { ball: 36 * k, name: 16 * k, button: gap + 34 * k }, rest = height - ball - pair - air.ball - air.name
  const z = Math.max(0, Math.min(k, Math.max((rest - air.button) / block, Math.min(0.6 * k, (rest - 10 * k) / block))))
  // Whatever is left over is shared out between the three. The button is in the same place with or without a field.
  const free = Math.max(0, rest - air.button - block * z), letters = ball + air.ball + free * 0.3
  const button = letters + block * z + air.name + free * 0.32 + field + gap
  const columns = Math.ceil((ROOM.width * k) / cell.width)
  return {
    picture: { columns, rows: Math.ceil((ROOM.height * k) / cell.height), left: Math.round((bodyColumns - columns) / 2) },
    button: { width: Math.round(ROOM.button.width * k), height: Math.round(tall) },
    pen: Math.max(1, Math.round(NAME.pen * z * 10) / 10), // the button and the field are drawn with the name's own pen
    above: Math.round((button / cell.height) * 10) / 10,
    over: Math.round(((button - gap - tall) / cell.height) * 10) / 10, // how many are ahead, above it
    field: { width: Math.round(NAME.width * k), height: Math.round(tall * FIELD_TALL), top: Math.round(((button - gap - tall * FIELD_TALL) / cell.height) * 10) / 10 },
    head: { width: Math.round(Math.min(760 * k, width * 0.96)), height: Math.round(head), top: Math.round(((button - gap - field) / cell.height) * 10) / 10 }, // over the field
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
/** How many times the button's height the name field is. Its letters are as many times the button's, and always that size. */
const FIELD_TALL = 2
/** Each letter's width, and the room there is for a name in the field, in the same units. All fields are of one shape, so this holds at any size. `other` is a letter in another script, set in the player's own font. */
const HIGH = LETTERING['Get In Line']!.high
export const NAME_FIT = { widths: Object.fromEntries(Object.entries(NAME_LETTERS).map(([k, [w]]) => [k, w])), other: HIGH * 1.4, room: (ROOM.button.width * WIDE * HIGH) / (ROOM.button.height * TALL) * 1.12 }
/** As much of a name as the field holds. */
export function fitName(text: string) {
  const all = [...text], wide = (t: string) => {
    const made = [...t.normalize('NFC')].map(c => NAME_FIT.widths[c] ?? NAME_FIT.widths[c.normalize('NFD')[0]!])
    return made.includes(undefined) ? made.length * NAME_FIT.other : made.reduce<number>((sum, w) => sum + w!, 0)
  }
  while (wide(all.join('')) > NAME_FIT.room) all.pop()
  return all.join('')
}

/** Words in the game's own capitals, or a name as it was typed and in the title's font; nothing when a letter has no outline, as in a name in another script. */
function lettered(text: string, isName = false) {
  const whole = LETTERING[text]
  if (whole) return { width: whole.width, high: whole.high, body: `<path d="${whole.d}"/>` }
  let x = 0, body = ''
  for (const one of (isName ? text : text.toUpperCase()).normalize('NFC')) {
    const table = isName ? NAME_LETTERS : LETTERS, letter = table[one] ?? table[one.normalize('NFD')[0]!]
    if (!letter) return
    if (letter[1]) body += `<path transform="translate(${x})" d="${letter[1]}"/>`
    x += letter[0]
  }
  return { width: Math.max(1, x - (isName ? 0 : 30)), high: HIGH, body }
}

type Look = { pen: number; fill: string; edge: string; ink: string; isLoading?: boolean; opacity?: number }

/** A long shape with fully round ends, drawn by hand in the same way. */
function rounded(w: number, h: number, shake: number, turn: number) {
  const m = 5, r = h / 2 - m, flat = w - 2 * m - 2 * r, bend = Math.PI * r, all = 2 * (flat + bend), steps = Math.round(all / 6)
  return `M${Array.from({ length: steps }, (_, i) => {
    const at = (all * i) / steps, left = m + r, right = w - m - r, on = at % (flat + bend), isBack = at >= flat + bend
    // The pen ends where it began, so its shake dies down there.
    const s = (Math.sin(at / 27 + turn) * 0.6 + Math.sin(at / 11 + turn * 2.7) * 0.4) * shake * Math.min(1, at / 30, (all - at) / 30)
    if (on < flat) return `${n(isBack ? right - on : left + on)} ${n(isBack ? h - m + s : m - s)}`
    const a = (on - flat) / r + (isBack ? Math.PI / 2 : -Math.PI / 2)
    return `${n((isBack ? left : right) + Math.cos(a) * (r + s))} ${n(h / 2 + Math.sin(a) * (r + s))}`
  }).join('L')}Z`
}

/** The name field: black, see-through and round at the ends, with a faint pen line that never quite keeps still. It is twice as tall as the button, and as wide as the title, which holds the longest name with its letters at full size. `isHint` is the text before anyone clicks in it; from then on an I-beam blinks after the letters. `mark`: a dealt name has no I-beam, and is lit up by a click, as the next letter takes its place. `isNo`: these words say a name was refused, so they are red and shake once. */
export function clubField(text: string, isHint: boolean, width: number, height: number, pen: number, isNo = false, mark: 'beam' | 'none' | 'picked' = 'beam') {
  const made = lettered(text, true), each = made ? made.width / made.high : text.length * 0.95 // how wide the words are for each unit of height
  const room = width - (height / FIELD_TALL) * 1.2, high = Math.min(height * TALL, room / Math.max(each, 1)), y = (height - high) / 2, wide = each * high, end = (width + wide) / 2
  // One line that bends slowly from each go to the next. Three taking turns, as round the button, flicker when they are see-through.
  const goes = [0, 1, 2].map(i => rounded(width, height, 0.9, 1 + i * 2.3))
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><style>.f{animation:f 3.6s ease-in-out infinite}@keyframes f{0%,to{d:path('${goes[0]}')}33%{d:path('${goes[1]}')}67%{d:path('${goes[2]}')}}.b{animation:b 1.06s step-end infinite}@keyframes b{0%{opacity:1}50%{opacity:0}}@keyframes s{20%,60%{transform:translateX(-${n(width * 0.03)}px)}40%,80%{transform:translateX(${n(width * 0.03)}px)}}.s{animation:s .45s ease-in-out}@media(prefers-reduced-motion:reduce){.b,.s,.f{animation:none}}</style>`
    + `<path d="${rounded(width, height, 0, 1)}" fill="#000" fill-opacity=".55"/>`
    + `<path class="f" d="${goes[0]}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="${pen}" stroke-linejoin="round"/>`
    + (mark === 'picked' && !isHint ? `<rect x="${n((width - wide) / 2 - high * 0.3)}" y="${n(y - high * 0.45)}" width="${n(wide + high * 0.6)}" height="${n(high * 1.9)}" rx="${n(high * 0.2)}" fill="#fff" fill-opacity=".22"/>` : '')
    // A letter with no outline made is set, with the rest, in the player's own font.
    + `<g${isNo ? ' class="s"' : ''}>` + (made ? `<g transform="translate(${n((width - wide) / 2)} ${n(y)}) scale(${(high / made.high).toFixed(4)})" ${isNo ? 'fill="#ff6b5e"' : isHint ? 'fill="#fff" fill-opacity=".6"' : 'fill="#fff"'}>${made.body}</g>`
      : `<text x="${n(width / 2)}" y="${n(y + high)}" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="${n(high * 1.4)}" fill="#fff">${text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`) + '</g>'
    + (!isHint && mark === 'beam' ? `<rect class="b" x="${n(text ? end + high * 0.2 : width / 2)}" y="${n(y - high * 0.3)}" width="${n(Math.max(2, high * 0.12))}" height="${n(high * 1.6)}" rx="1" fill="#fff"/>` : '') + '</svg>'
}

/** The headline over the name field, in the game's handwriting, plain white. Set in whichever such font the player has, so there is room for a wide one. */
export function clubHead(text: string, width: number, height: number) {
  const size = Math.min(height * 0.8, width / (text.length * 0.6))
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><text x="${n(width / 2)}" y="${n(height / 2 + size * 0.2)}" text-anchor="middle" font-family="Bradley Hand, Segoe Print, Noteworthy, Comic Neue, cursive" font-weight="700" font-size="${n(size)}" fill="#fff" stroke="#fff" stroke-width="${n(size * 0.018)}">${text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text></svg>`
}

/** The button: solid, with the website's white pen line round it. `loading` has dots after the words; `off` is the same button with its colour gone and all of it see-through, while there is no name. */
export function clubButton(text: string, width: number, height: number, state: 'rest' | 'loading' | 'off', { orange }: { orange: string }, pen: number) {
  return drawnBox(text, width, height, { pen, fill: state === 'off' ? '#878787' : orange, edge: '#fff', ink: '#fff', isLoading: state === 'loading', opacity: state === 'off' ? 0.4 : 1 })
}

/** A box ruled by hand, like the website's: drawn three times over and shown in turn, so the hand seems alive. */
function drawnBox(text: string, width: number, height: number, { pen, fill, edge, ink, isLoading, opacity = 1 }: Look) {
  const made = lettered(text), wide = made ? made.width / made.high : text.length * 0.95 // how wide the words are for each unit of height
  const high = Math.min(height * TALL, (width * (text.length > 11 ? WIDE : 0.7)) / wide), y = (height - high) / 2
  const x = width / 2 - (isLoading ? high * 0.85 : 0), end = x + (wide * high) / 2
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" stroke-linejoin="round"><style>`
    + '.f{visibility:hidden;animation:f .9s step-end infinite}.f1{animation-delay:-.6s}.f2{animation-delay:-.3s}@keyframes f{0%{visibility:visible}34%{visibility:hidden}}'
    + '.d{animation:d 1.4s step-end infinite}@keyframes d{0%{opacity:.25}25%{opacity:1}}.d1{animation-name:e}@keyframes e{0%{opacity:.25}50%{opacity:1}}.d2{animation-name:g}@keyframes g{0%{opacity:.25}75%{opacity:1}}'
    + '@media(prefers-reduced-motion:reduce){.f{animation:none}.f0{visibility:visible}}</style>'
    // The box itself never blinks: only the pen lines round it take turns, each staying a moment into the next one's.
    + `<g opacity="${opacity}"><path d="${ruled(width, height, 0, 1)}" fill="${fill}"/>`
    + [0, 1, 2].map(i => `<g class="f f${i}"><path d="${ruled(width, height, 1, 1 + i * 2.3)}" fill="${fill}" stroke="${edge}" stroke-width="${pen}"/><path d="${ruled(width, height, 2.2, 4 + i * 1.7)}" fill="none" stroke="${edge}" stroke-opacity=".7" stroke-width="${n(pen * 0.45)}"/></g>`).join('')
    // Words with no outlines made are set in the player's own font.
    + (made ? `<g transform="translate(${n(x - (wide * high) / 2)} ${n(y)}) scale(${(high / made.high).toFixed(4)})" fill="${ink}">${made.body}</g>`
      : `<text x="${n(x)}" y="${n(y + high)}" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="${n(high * 1.4)}" fill="${ink}">${text.toUpperCase().replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`)
    + (isLoading ? [0, 1, 2].map(i => `<circle class="d d${i}" cx="${n(end + high * (0.55 + i * 0.48))}" cy="${n(y + high * 0.94)}" r="${n(high * 0.1)}" fill="${ink}"/>`).join('') : '') + '</g></svg>'
}

/** The number of a line that not everyone is in: a small black pill, sized by the button it stands under. */
export function clubTag(text: string, buttonHeight: number) {
  const made = lettered(text), high = Math.max(9, buttonHeight * 0.2), height = Math.round(high * 2.2), wide = made ? (made.width / made.high) * high : text.length * high * 0.95, width = Math.round(wide + high * 2.2)
  const source = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" rx="${n(height / 2)}" fill="#000"/>`
    + (made ? `<g transform="translate(${n((width - wide) / 2)} ${n((height - high) / 2)}) scale(${(high / made.high).toFixed(4)})" fill="#fff">${made.body}</g>` : `<text x="${n(width / 2)}" y="${n((height + high) / 2)}" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="${n(high * 1.4)}" fill="#fff">${text}</text>`) + '</svg>'
  return { source, width, height }
}

/** Words where the button would be, plain, so that nobody tries to press them. A dark edge keeps them clear of the lights. */
export function clubWords(text: string, width: number, height: number) {
  const size = Math.max(14, Math.min(24, height * 0.4, (width * 0.9) / (text.length * 0.55)))
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><text x="${n(width / 2)}" y="${n(height / 2 + size * 0.35)}" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="600" font-size="${n(size)}" fill="#fff" stroke="#1a1430" stroke-width="6" stroke-linejoin="round" paint-order="stroke">${text}</text></svg>`
}
