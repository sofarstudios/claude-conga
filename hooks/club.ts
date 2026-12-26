// The start screen: a night club, all in lines and gradients, so it is sharp at any size and the same on every computer.
import type { Cell } from './layout'
import { LETTERING } from './lettering'

const PINK = '#ff2bd6', CYAN = '#19e3ff', VIOLET = '#7a3cff'
const n = (v: number) => String(Math.round(v * 10) / 10)

/** How wide the words are for each unit of height. Words with no outlines made are guessed at, and set in the player's own font. */
const wideOf = (text: string) => LETTERING[text] ? LETTERING[text].width / LETTERING[text].high : text.length * 0.95
/** The words in capitals `high` pixels tall, centred on `x` with their top at `y`. `look` is how to paint them. */
function lettering(text: string, x: number, y: number, high: number, look: string) {
  const made = LETTERING[text]
  return made
    ? `<path transform="translate(${n(x - (wideOf(text) * high) / 2)} ${n(y)}) scale(${(high / made.high).toFixed(4)})" d="${made.d}" ${look}/>`
    : `<text x="${n(x)}" y="${n(y + high)}" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="${n(high * 1.4)}" ${look}>${text.toUpperCase().replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`
}

const mix = (a: string, b: string, t: number) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')

/** A mirror ball of radius `r`: every tile a flat facet that catches the pink light, the cyan light, the lamp, or the dark. */
function mirrorBall(cx: number, cy: number, r: number, random: () => number) {
  const rows = 15, tilt = 0.32
  const at = (lat: number, lon: number) => {
    const x = Math.cos(lat) * Math.sin(lon), y = Math.sin(lat), z = Math.cos(lat) * Math.cos(lon)
    return [cx + x * r, cy + (y * Math.cos(tilt) + z * Math.sin(tilt) * 0.55) * r * 0.985, z * Math.cos(tilt) - y * Math.sin(tilt) * 0.55]
  }
  let tiles = '', twinkles = ''
  for (let i = 0; i < rows; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / rows, b = a + Math.PI / rows, middle = (a + b) / 2
    const count = Math.max(5, Math.round(Math.cos(middle) * 30)), w = (Math.PI * 2) / count
    for (let j = 0; j < count; j++) {
      const lon = j * w - Math.PI, centre = at(middle, lon + w / 2)
      if (centre[2] < 0.02) continue
      const gap = 0.07, corners = [[a, lon], [a, lon + w], [b, lon + w], [b, lon]].map(([p, q]) => {
        const [x, y] = at(p, q); return [x + (centre[0] - x) * gap, y + (centre[1] - y) * gap]
      })
      const u = (centre[0] - cx) / r, v = (centre[1] - cy) / r, spark = random()
      let colour = mix('#0b0a1c', '#3b3f66', Math.max(0, 0.75 - 0.5 * v + (spark - 0.5) * 0.7) * 0.8)
      colour = mix(colour, PINK, Math.max(0, Math.min(0.85, -u * 0.95 + v * 0.25 + (random() - 0.55) * 0.8)))
      colour = mix(colour, CYAN, Math.max(0, Math.min(0.85, u * 0.95 + v * 0.1 + (random() - 0.55) * 0.8)))
      const lamp = Math.hypot(u + 0.28, v + 0.42)
      if (lamp < 0.62) colour = mix(colour, '#ffffff', Math.min(1, (0.62 - lamp) * 1.5 * (0.35 + spark)))
      const points = corners.map(p => p.map(n).join(' ')).join('L')
      tiles += `<path d="M${points}Z" fill="${colour}"/>`
      if (random() < 0.16) twinkles += `<path class="t" style="animation-delay:-${n(random() * 4)}s" d="M${points}Z"/>`
    }
  }
  const star = (x: number, y: number, s: number, delay: number) => `<path class="s" style="animation-delay:-${delay}s;transform-origin:${n(x)}px ${n(y)}px" d="M${n(x)} ${n(y - s)}Q${n(x)} ${n(y)} ${n(x + s)} ${n(y)}Q${n(x)} ${n(y)} ${n(x)} ${n(y + s)}Q${n(x)} ${n(y)} ${n(x - s)} ${n(y)}Q${n(x)} ${n(y)} ${n(x)} ${n(y - s)}Z"/>`
  return `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="#07060f"/>${tiles}<g fill="#fff">${twinkles}</g>`
    + `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="url(#round)"/>`
    + `<g fill="#fff">${star(cx - r * 0.34, cy - r * 0.45, r * 0.38, 0)}${star(cx + r * 0.62, cy - r * 0.3, r * 0.3, 1.3)}${star(cx - r * 0.7, cy + r * 0.34, r * 0.24, 2.4)}</g>`
}

/** Where everything goes in a pane this big, in pixels: the ball hangs from the top edge, then the sign, then the button. */
export function clubLayout(width: number, height: number, cell: Cell) {
  const button = { width: Math.round(width * 0.42), height: Math.round(Math.min(width * 0.1, height * 0.12)) }
  const sign = Math.min(width * 0.072, height * 0.075), small = sign * 0.4
  const words = small + sign * 0.55 + sign, spare = height - button.height - words - sign * 3.4
  const r = Math.min(width * 0.185, spare / 2.9)
  const hasBall = r > 22, ballY = r * 1.75
  const signY = hasBall ? r * 2.75 + sign * 0.95 : Math.max(8, (height - words - button.height - sign * 1.2) / 2)
  const above = Math.ceil((signY + words + sign * 1.15) / cell.height)
  return { button, sign, small, r: hasBall ? r : 0, ballY, signY, above }
}

/** The whole room but for the button, `width` by `height`. With Reduce Motion on, nothing travels, grows or flickers: lights only fade up and down. */
export function clubScene(text: string, width: number, height: number, place: ReturnType<typeof clubLayout>) {
  let seed = 4242
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const cx = width / 2, { r, ballY, sign, small, signY } = place, cy = r ? ballY : 0, far = Math.hypot(width, height)
  // Beams from the ball, fading as they go.
  const beam = (angle: number, spread: number, colour: string, k: number) => {
    const end = (a: number) => `${n(cx + Math.cos(a) * far)} ${n(cy + Math.sin(a) * far)}`
    return `<path class="b" style="animation-delay:-${k * 1.7}s;animation-duration:${9 + k * 2}s;transform-origin:${n(cx)}px ${n(cy)}px" d="M${n(cx)} ${n(cy)}L${end(angle - spread)}L${end(angle + spread)}Z" fill="url(#${colour})"/>`
  }
  const beams = [[0.32, 0.07, 'pink'], [0.86, 0.05, 'cyan'], [1.33, 0.06, 'violet'], [1.86, 0.06, 'cyan'], [2.33, 0.05, 'violet'], [2.86, 0.07, 'pink'], [-0.16, 0.04, 'cyan'], [3.36, 0.04, 'violet']].map(([a, s, c], k) => beam(a as number, s as number, c as string, k)).join('')
  // The flecks a mirror ball throws round the walls, in rings, turning slowly.
  let flecks = ''
  if (r) for (let ring = 0; ring < 11; ring++) {
    const away = r * (1.4 + ring * 0.46), count = 12 + ring * 4
    for (let i = 0; i < count; i++) {
      if (random() < 0.36) continue
      const a = ((i + (ring % 2) / 2) / count) * Math.PI * 2, size = r * (0.026 + ring * 0.0052), x = cx + Math.cos(a) * away, y = cy + Math.sin(a) * away
      flecks += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(size * 1.5)}" ry="${n(size)}" transform="rotate(${Math.round((a * 180) / Math.PI)} ${n(x)} ${n(y)})" fill="${[PINK, CYAN, '#fff', VIOLET][Math.floor(random() * 4)]}" opacity="${(0.2 + random() * 0.5).toFixed(2)}"/>`
    }
  }
  const words = text.split(' '), big = words.slice(-2).join(' '), little = words.slice(0, -2).join(' ')
  const fit = (t: string, high: number) => Math.min(high, (width * 0.86) / wideOf(t))
  const fade = (id: string, colour: string) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${n(cx)}" cy="${n(cy)}" r="${n(Math.min(far, height * 0.95))}"><stop offset="0" stop-color="${colour}" stop-opacity=".55"/><stop offset=".45" stop-color="${colour}" stop-opacity=".16"/><stop offset="1" stop-color="${colour}" stop-opacity="0"/></radialGradient>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><style>`
    + `.b{animation:sway 10s ease-in-out infinite alternate}.w{animation:turn 90s linear infinite}.t{animation:twinkle 2.8s ease-in-out infinite;opacity:0}.s{animation:star 3.6s ease-in-out infinite}.h{animation:hum 7s linear infinite}`
    + `@keyframes sway{from{transform:rotate(-7deg)}to{transform:rotate(7deg)}}@keyframes turn{to{transform:rotate(360deg)}}@keyframes twinkle{0%,70%,100%{opacity:0}84%{opacity:.95}}@keyframes star{0%,100%{transform:scale(.25);opacity:.2}50%{transform:scale(1);opacity:1}}@keyframes hum{0%,91%,94%,100%{opacity:1}92%,95%{opacity:.55}}`
    + `@keyframes glow{0%,100%{opacity:.25}50%{opacity:1}}@keyframes dim{from{opacity:.45}to{opacity:1}}@media (prefers-reduced-motion:reduce){.w,.h{animation:none}.b{animation-name:dim}.s{animation-name:glow}}</style><defs>`
    + `<radialGradient id="room" cx=".5" cy="${n(cy / height)}" r=".95"><stop offset="0" stop-color="#2a0f4f"/><stop offset=".45" stop-color="#0f0624"/><stop offset="1" stop-color="#030108"/></radialGradient>`
    + `<radialGradient id="round" cx=".36" cy=".28" r=".8"><stop offset=".45" stop-color="#05030d" stop-opacity="0"/><stop offset="1" stop-color="#05030d" stop-opacity=".82"/></radialGradient>`
    + `<linearGradient id="string" x2="0" y2="1"><stop offset="0" stop-color="#5d5a7a"/><stop offset="1" stop-color="#d9d6f2"/></linearGradient>`
    + `<filter id="glow" x="-20%" y="-100%" width="140%" height="300%"><feGaussianBlur stdDeviation="${n((LETTERING[big]?.high ?? sign) * 0.3)}"/><feComponentTransfer><feFuncA type="linear" slope=".6"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>`
    + fade('pink', PINK) + fade('cyan', CYAN) + fade('violet', VIOLET) + '</defs>'
    + `<rect width="${width}" height="${height}" fill="url(#room)"/>${beams}`
    + (r ? `<g class="w" style="transform-origin:${n(cx)}px ${n(cy)}px">${flecks}</g>` : '')
    + (r ? `<rect x="${n(cx - 1)}" width="2" height="${n(cy - r)}" fill="url(#string)"/><rect x="${n(cx - r * 0.1)}" y="${n(cy - r * 1.09)}" width="${n(r * 0.2)}" height="${n(r * 0.13)}" rx="2" fill="#8f8bb0"/>${mirrorBall(cx, cy, r, random)}` : '')
    + (little && lettering(little, cx, signY, fit(little, small), `fill="${CYAN}"`))
    + `<g class="h">${lettering(big, cx, signY + small + sign * 0.55, fit(big, sign), `fill="${PINK}" filter="url(#glow)"`)}</g></svg>`
}

/** The button's face: black with a pink outline. `pressed` fills it pink for a blink; a number is how many dots of three are lit after the words. */
export function clubButton(text: string, width: number, height: number, state: 'rest' | 'pressed' | number = 'rest') {
  const high = Math.min(height * 0.25, (width * 0.7) / wideOf(text)), ink = state === 'pressed' ? '#000' : '#fff'
  const dots = typeof state === 'number' ? state : undefined, shift = dots === undefined ? 0 : high * 0.85
  const end = width / 2 - shift + (wideOf(text) * high) / 2
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
    + `<rect x="2" y="2" width="${width - 4}" height="${height - 4}" rx="${n(height * 0.2)}" fill="${state === 'pressed' ? PINK : '#000'}" stroke="${PINK}" stroke-width="2"/>`
    + lettering(text, width / 2 - shift, (height - high) / 2, high, `fill="${ink}"`)
    + (dots === undefined ? '' : [0, 1, 2].map(i => `<circle cx="${n(end + high * (0.55 + i * 0.48))}" cy="${n((height + high) / 2 - high * 0.06)}" r="${n(high * 0.1)}" fill="#fff" fill-opacity="${i < dots ? 1 : 0.25}"/>`).join('')) + '</svg>'
}
