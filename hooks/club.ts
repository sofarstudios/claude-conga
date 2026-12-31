// What is written and pressed on the start screen: the name field, the headline and the buttons. The room behind them is in night.ts.
import { LETTERING, LETTERS, NAME_LETTERS } from './lettering'
import { ticking } from './night'

const n = (v: number) => String(Math.round(v * 10) / 10)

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
export const NAME_FIT = { widths: Object.fromEntries(Object.entries(NAME_LETTERS).map(([k, [w]]) => [k, w])), other: HIGH * 1.4, room: (294 * WIDE * HIGH) / (66 * TALL) * 1.12 }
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
export function lettered(text: string, isName = false) {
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
export function rounded(w: number, h: number, shake: number, turn: number) {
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
  const size = Math.min(height * 0.62, width / (text.length * 0.6))
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><text x="${n(width / 2)}" y="${n(height / 2 + size * 0.2)}" text-anchor="middle" font-family="Bradley Hand, Segoe Print, Noteworthy, Comic Neue, cursive" font-weight="700" font-size="${n(size)}" fill="#fff" stroke="#fff" stroke-width="${n(size * 0.018)}">${text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text></svg>`
}

/** The button: solid, with the website's white pen line round it. `loading` has dots after the words; `off` is the same button with its colour gone and all of it see-through, while there is no name. */
export function clubButton(text: string, width: number, height: number, state: 'rest' | 'loading' | 'off', { orange }: { orange: string }, pen: number) {
  return drawnBox(text, width, height, { pen, fill: state === 'off' ? '#878787' : orange, edge: '#fff', ink: '#fff', isLoading: state === 'loading', opacity: state === 'off' ? 0.4 : 1 })
}

/** What lies over a button the game draws while the pointer is on it: light in the button's own shape. */
export const clubLight = (width: number, height: number) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><path d="${ruled(width, height, 0, 1)}" fill="#fff" fill-opacity=".2"/></svg>`
/** The same for what is round: a soft glow. */
export const roundLight = (width: number, height: number) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><radialGradient id="g"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".6" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><ellipse cx="${n(width / 2)}" cy="${n(height / 2)}" rx="${n(width / 2)}" ry="${n(height / 2)}" fill="url(#g)"/></svg>`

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

/** Where a player is in line, said in the title's own letters, and under it who is drawing. A dark edge keeps them clear of the lights. */
export function clubPlace(lines: string[], small: string, width: number, height: number) {
  const words = [...lines, ...(small ? [small] : [])].map(text => ({ text, made: lettered(text, true) }))
  const each = ({ text, made }: (typeof words)[number]) => (made ? made.width / made.high : text.length * 0.95), big = words.slice(0, lines.length)
  const high = Math.min(height * 0.105, (width * 0.86) / Math.max(...big.map(each))), low = small ? Math.min(high * 0.58, height * 0.062, (width * 0.86) / each(words.at(-1)!)) : 0
  let y = (height - (high * (1 + 1.62 * (lines.length - 1)) + (small ? high * 0.95 + low : 0))) / 2
  if (!small) y -= high * 0.81 * (lines.length - 1) // the last line stands where a single one would, and the others above it
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` + words.map((word, i) => {
    const isSmall = i >= lines.length, tall = isSmall ? low : high, wide = each(word) * tall, top = y, edge = tall * (isSmall ? 0.4 : 0.3)
    y += i === lines.length - 1 ? high * 1.95 : high * 1.62
    return word.made
      ? `<g transform="translate(${n((width - wide) / 2)} ${n(top)}) scale(${(tall / word.made.high).toFixed(4)})" fill="#fff" stroke="#1a1430" stroke-width="${n((edge * word.made.high) / tall)}" stroke-linejoin="round" paint-order="stroke">${word.made.body}</g><g transform="translate(${n((width - wide) / 2)} ${n(top)}) scale(${(tall / word.made.high).toFixed(4)})" fill="#fff">${word.made.body}</g>`
      : `<text x="${n(width / 2)}" y="${n(top + tall)}" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="${n(tall * 1.4)}" fill="#fff" stroke="#1a1430" stroke-width="${n(edge)}" stroke-linejoin="round" paint-order="stroke">${word.text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`
  }).join('') + '</svg>'
}

/** In the lobby, under the ball: who is drawing and the time they have left, small and in one row, as wide as it needs to be. Black and see-through like the name field. */
export function clubCard(name: string, words: string, ms: number | undefined, most: number, height: number) {
  const pad = height * 0.5, high = height * 0.36, gap = high * 0.62, nought = NAME_LETTERS['0']![0], [dot, stop] = NAME_LETTERS['.']!, long = ms === undefined ? 0 : (3 * nought + dot * 1.4) / HIGH // the time is in the letters of the name
  const said = [name, words].map(text => ({ text, made: lettered(text, true) })), each = said.map(({ text, made }) => (made ? made.width / made.high : text.length * 0.95))
  const between = long && gap * 1.8, tall = Math.min(high, (most - 2 * pad - gap - between) / (each[0]! + each[1]! + long)), clock = long * tall, y = (height - tall) / 2 // a very long name makes the words smaller
  const width = Math.ceil(2 * pad + gap + (each[0]! + each[1]!) * tall + clock + between)
  const put = (i: number, x: number, opacity: number) => {
    const { text, made } = said[i]!
    return made ? `<g transform="translate(${n(x)} ${n(y)}) scale(${(tall / made.high).toFixed(4)})" fill="#fff" fill-opacity="${opacity}">${made.body}</g>`
      : `<text x="${n(x)}" y="${n(y + tall)}" font-family="system-ui, sans-serif" font-weight="800" font-size="${n(tall * 1.4)}" fill="#fff" fill-opacity="${opacity}">${text.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`
  }
  // Each digit is drawn once and used wherever it comes, or the picture would be too big for the app.
  const used = '0123456789'.split('').map(c => `<path id="d${c}" d="${NAME_LETTERS[c]![1]}"/>`).join('') + `<g id="dd">${[-425, -125].map(y => `<path transform="translate(0 ${y})" d="${stop}"/>`).join('')}</g>` // this font has no colon: two of its full stops
  const digits = (said: string) => {
    let x = 0, body = ''
    for (const c of said) {
      const cell = c === ':' ? dot * 1.4 : nought // all as wide as a nought, so that nothing moves as it counts
      body += `<use href="#d${c === ':' ? 'd' : c}" x="${Math.round(x + (cell - (c === ':' ? dot : NAME_LETTERS[c]![0])) / 2)}"/>`; x += cell
    }
    return body
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" rx="${n(height / 2)}" fill="#000" fill-opacity=".55"/>`
    + put(0, pad, 1) + put(1, pad + each[0]! * tall + gap, 0.65) + (ms === undefined ? '' : `<defs>${used}</defs><g fill="#fff" transform="translate(${n(width - pad - clock)} ${n(y)}) scale(${(tall / HIGH).toFixed(4)})">${ticking(ms, digits)}</g>`) + '</svg>'
}

/** Words where the button would be, plain, so that nobody tries to press them. A dark edge keeps them clear of the lights. */
export function clubWords(text: string, width: number, height: number) {
  const size = Math.max(14, Math.min(24, height * 0.4, (width * 0.9) / (text.length * 0.55)))
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><text x="${n(width / 2)}" y="${n(height / 2 + size * 0.35)}" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="600" font-size="${n(size)}" fill="#fff" stroke="#1a1430" stroke-width="6" stroke-linejoin="round" paint-order="stroke">${text}</text></svg>`
}
