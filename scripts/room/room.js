// The disco room, drawn like the game's drawings: a pen that shakes, loose washes, hatching. The ball is the game's icon.
// Made by scripts/lettering.swift from Prompt (© 2015 Cadson Demak, SIL Open Font License 1.1). Capitals, 1000 to the em.
const LETTERING                                                             = {
  'Claude Conga': { width: 7640, high: 714, d: 'M319 729Q225 729 153 696Q80 663 40 600Q0 537 0 452Q0 409 10 365Q46 192 167 96Q287 0 474 0Q551 0 608 13Q664 26 708 55L660 279Q623 247 572 233Q521 219 449 219Q371 219 319 257Q266 294 251 365Q245 390 245 412Q245 462 280 487Q314 511 387 511Q457 511 516 496Q575 480 632 448L585 671Q470 729 319 729ZM760 15L997 15L891 515L1152 515L1110 714L612 714ZM1519 15L1743 15L1875 714L1637 714L1617 592L1409 592L1339 714L1091 714ZM1602 418L1585 257L1498 418ZM2174 729Q2085 729 2023 697Q1961 665 1930 609Q1898 553 1898 479Q1898 441 1907 399L1989 15L2226 15L2146 392Q2140 420 2140 442Q2140 477 2159 494Q2177 511 2221 511Q2273 511 2303 481Q2333 451 2345 392L2425 15L2663 15L2581 399Q2511 729 2174 729ZM2714 15L2974 15Q3073 15 3148 50Q3222 84 3263 147Q3303 209 3303 291Q3303 327 3296 361Q3260 538 3143 626Q3026 714 2834 714L2566 714ZM2896 494Q2964 494 3002 462Q3040 430 3055 361Q3060 334 3060 316Q3060 276 3035 256Q3009 235 2951 235L2904 235L2849 494ZM3405 15L3923 15L3881 214L3600 214L3587 275L3786 275L3748 454L3549 454L3536 515L3817 515L3775 714L3257 714ZM4460 729Q4366 729 4294 696Q4221 663 4181 600Q4141 537 4141 452Q4141 409 4151 365Q4187 192 4308 96Q4428 0 4615 0Q4692 0 4749 13Q4805 26 4849 55L4801 279Q4764 247 4713 233Q4662 219 4590 219Q4512 219 4460 257Q4407 294 4392 365Q4386 390 4386 412Q4386 462 4421 487Q4455 511 4528 511Q4598 511 4657 496Q4716 480 4773 448L4726 671Q4611 729 4460 729ZM5084 729Q4998 729 4927 694Q4856 658 4815 593Q4773 527 4773 442Q4773 405 4782 365Q4805 256 4869 174Q4933 91 5029 46Q5125 0 5239 0Q5329 0 5400 35Q5470 70 5510 135Q5550 200 5550 285Q5550 323 5541 365Q5518 473 5454 556Q5389 638 5294 684Q5198 729 5084 729ZM5132 506Q5192 506 5239 468Q5286 430 5300 365Q5305 338 5305 320Q5305 224 5192 224Q5131 224 5084 262Q5036 300 5023 365Q5017 392 5017 415Q5017 460 5045 483Q5072 506 5132 506ZM5651 15L5860 15L5999 340L6068 15L6295 15L6147 714L5938 714L5799 388L5730 714L5503 714ZM6566 729Q6472 729 6400 696Q6327 663 6287 600Q6247 537 6247 452Q6247 409 6257 365Q6281 252 6346 170Q6410 88 6507 44Q6603 0 6721 0Q6799 0 6855 13Q6910 26 6955 55L6907 277Q6871 245 6820 231Q6768 217 6696 217Q6618 217 6565 256Q6512 294 6497 365Q6490 394 6490 423Q6490 472 6520 497Q6550 521 6621 521Q6650 521 6674 513L6688 447L6611 447L6640 311L6925 311L6849 670Q6734 729 6566 729ZM7284 15L7508 15L7640 714L7402 714L7382 592L7174 592L7104 714L6856 714ZM7367 418L7350 257L7263 418Z' },
}

const TAU = Math.PI * 2, INK = '#14101f', CHALK = '#fbf6ea', ORANGE = '#d97757', PINK = '#ee5fae', BLUE = '#6fb6d8', VIOLET = '#8f6fc6', GOLD = '#edb94a'
let seed = 77, wobble = 0, c
const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const tab = Array.from({ length: 4096 }, R)
const noise = t => { const i = Math.floor(t), f = t - i, s = f * f * (3 - 2 * f); return tab[i & 4095] * (1 - s) + tab[(i + 1) & 4095] * s }
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')

/** One stroke of a nib: it swells and thins, and the hand shakes. `wobble` moves the shake, not the drawing. */
function nib(p, w, { shake = 1.5, colour = INK, taper = 0, heavy } = {}) {
  const k = R() * 3000 + wobble, m = p.length
  let last
  c.strokeStyle = colour; c.lineCap = 'round'
  for (let i = 0; i < m; i++) {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(m - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const s = (noise(k + i * 0.12) - 0.5) * 2 * shake, q = [p[i][0] - ((b[1] - a[1]) / l) * s, p[i][1] + ((b[0] - a[0]) / l) * s]
    if (last) {
      const t = i / m, e = taper ? Math.min(1, t / taper, (1 - t) / taper) : 1
      c.lineWidth = Math.max(0.4, w * (0.55 + 0.8 * noise(k + 300 + i * 0.06) + (heavy ? heavy(q) : 0)) * (0.25 + 0.75 * e))
      c.beginPath(); c.moveTo(...last); c.lineTo(...q); c.stroke()
    }
    last = q
  }
}
const line = (x, y, u, v, step = 8) => { const n = Math.max(3, Math.ceil(Math.hypot(u - x, v - y) / step)); return Array.from({ length: n + 1 }, (_, i) => [x + ((u - x) * i) / n, y + ((v - y) * i) / n]) }
const oval = (x, y, a, b, turn = 0, n = 220) => Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * TAU, u = Math.cos(t) * a, v = Math.sin(t) * b; return [x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn)] })
const trace = p => { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.closePath() }
const fill = (p, f) => { trace(p); c.fillStyle = f; c.fill() }

/** The ball in the game's icon, `r` big. */
function ball(x, y, r) {
  const RAD = 408, TILT = 0.3, rows = 10, wash = ['#5b86b5', '#8f6fa6', '#e4788a', '#e08a4a', '#edb94a', '#7d9a5a']
  const at = (lat, lon) => { const z = Math.cos(lat) * Math.cos(lon), v = -Math.sin(lat); return [Math.cos(lat) * Math.sin(lon) * RAD, (v * Math.cos(TILT) + z * Math.sin(TILT)) * RAD, z * Math.cos(TILT) - v * Math.sin(TILT)] }
  c.save(); c.translate(x, y); c.scale(r / RAD, r / RAD)
  const top = (-y * RAD) / r
  fill(oval(0, 0, RAD, RAD), '#3a3f4c')
  for (let i = 0; i < rows; i++) {
    const la = -Math.PI / 2 + (Math.PI * i) / rows, lb = la + Math.PI / rows, mid = (la + lb) / 2, n = Math.max(4, Math.round(Math.cos(mid) * 18)), off = ((i % 2) * Math.PI) / n
    for (let j = 0; j < n; j++) {
      const o = off + (j / n) * TAU, w = TAU / n, g = 0.02, gw = g / Math.max(0.3, Math.cos(mid)), cen = at(mid, o + w / 2)
      if (cen[2] < -0.12) continue
      const P = [], A = la + g, B = lb - g, L = o + gw, Q = o + w - gw, N = 6
      for (let k = 0; k <= N; k++) P.push(at(A, L + ((Q - L) * k) / N))
      for (let k = 0; k <= N; k++) P.push(at(A + ((B - A) * k) / N, Q))
      for (let k = 0; k <= N; k++) P.push(at(B, Q - ((Q - L) * k) / N))
      for (let k = 0; k <= N; k++) P.push(at(B - ((B - A) * k) / N, L))
      if (P.some(p => p[2] < -0.02)) continue
      const u = cen[0] / RAD, v = cen[1] / RAD, dark = 0.62 * u + 0.62 * v
      const hue = wash[Math.floor((((Math.atan2(v, u) / TAU + 1.12) % 1) * 6 + noise(i * 3.1 + j * 1.7) * 1.6) % 6)]
      let f = mix(hue, CHALK, Math.max(0, Math.min(0.9, 0.28 - dark * 0.62 + (R() - 0.5) * 0.5)))
      if (dark > 0.25) f = mix(f, '#3a3f4c', Math.min(0.5, (dark - 0.25) * 0.65))
      if (R() < 0.2 && dark < 0.3) f = '#fffdf6'
      fill(P, f)
      if (dark > 0.3) { c.save(); trace(P); c.clip(); for (let h = -90; h < 90; h += 13) nib(line(cen[0] + h - 52, cen[1] + 52, cen[0] + h + 52, cen[1] - 52), 2.6, { shake: 1.2, colour: INK + 'b0' }); c.restore() }
      nib(P.concat([P[0]]), 4.4, { shake: 1.5 })
    }
  }
  nib(oval(0, 0, RAD, RAD), 14, { shake: 3, heavy: q => 0.7 * Math.max(0, (q[0] + q[1]) / RAD / 1.4) })
  nib(oval(0, 0, RAD + 13, RAD + 13), 4, { shake: 6, colour: CHALK })
  // The hanger: a collar and a drum standing on the ball's pole, seen from a little above like the ball itself, then a loop for the cord.
  const flat = Math.sin(TILT), up = Math.cos(TILT)
  const arc = (y, rad, from, to, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const t = from + ((to - from) * i) / n; return [Math.cos(t) * rad, y + Math.sin(t) * rad * flat] })
  const drum = (y, rad, tall) => {
    const lid = y - tall * up, side = [...arc(y, rad, 0, Math.PI), ...arc(lid, rad, Math.PI, 0)]
    const metal = c.createLinearGradient(-rad, 0, rad, 0)
    for (const [at, tone] of [[0, '#8d979f'], [0.22, '#e9eef0'], [0.42, '#b9c3c8'], [0.75, '#7d8792'], [1, '#59616e']]) metal.addColorStop(at, tone)
    fill(side, metal)
    c.save(); trace(side); c.clip()
    for (let x = rad * 0.3; x < rad * 1.3; x += 9) nib(line(x - 16, y + rad * flat + 6, x + 16, lid - 4, 5), 2.6, { shake: 1, colour: INK + 'b0' })
    c.restore()
    fill(arc(lid, rad, 0, TAU), '#d3dade')
    nib([...line(-rad, lid, -rad, y, 6), ...arc(y, rad, Math.PI, 0), ...line(rad, y, rad, lid, 6)], 8, { shake: 1.2 })
    nib(arc(lid, rad, 0, TAU), 6, { shake: 1 })
    return lid
  }
  const seat = -RAD * 0.985 * up, lid = drum(drum(seat, 78, 15), 50, 38)
  nib(line(0, top - 20, 0, lid - 40, 14), 9, { shake: 1.6, colour: '#c3ccd0' })
  nib(oval(0, lid - 20, 14, 22, 0, 40), 15, { shake: 0.6 }); nib(oval(0, lid - 20, 14, 22, 0, 40), 6, { shake: 0.6, colour: '#d3dade' })
  const spark = (x, y, s) => {
    const p = []
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 - Math.PI / 2, b = a + Math.PI / 4, d = a + Math.PI / 2
      for (let k = 0; k < 16; k++) { const t = k / 16; p.push([Math.cos, Math.sin].map((f, n) => [x, y][n] + s * ((1 - t) ** 2 * f(a) + 2 * t * (1 - t) * 0.13 * f(b) + t * t * f(d)))) }
    }
    p.push(p[0]); fill(p, '#fffdf6'); nib(p, 9, { shake: 1 })
  }
  const breath = 1 + (wobble % 3) * 0.06
  spark(-174, -164, 128 * breath); spark(326, -298, 100 / breath)
  c.restore()
}

/** The words' outlines as points, worked out once. */
const outlines = {}
function outline(text) {
  return (outlines[text] ??= LETTERING[text].d.match(/M[^M]*/g).map(d => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'path'); el.setAttribute('d', d)
    const long = el.getTotalLength(), n = Math.max(8, Math.ceil(long / 28))
    return Array.from({ length: n + 1 }, (_, i) => { const p = el.getPointAtLength((long * i) / n); return [p.x, p.y] })
  }))
}
/** Words in capitals `high` tall: a wash that misses its outline a little, hatched low down, then the pen. */
function words(text, x, y, high, colour) {
  const { width, high: H, d } = LETTERING[text], k = high / H, shape = new Path2D(d)
  c.save(); c.translate(x - (width * k) / 2, y); c.scale(k, k)
  c.save(); c.translate(26, 30); c.fillStyle = INK; c.fill(shape); c.restore()
  c.save(); c.translate(-9, -7); c.fillStyle = colour; c.fill(shape); c.restore()
  c.save(); c.clip(shape)
  for (let h = -400; h < width + 200; h += 34) nib(line(h, H + 20, h + 330 + noise(h) * 160, H * (0.52 - noise(h * 0.7) * 0.3), 30), 7, { shake: 5, colour: '#8a3a1fa0', taper: 0.3 })
  c.restore()
  for (const p of outline(text)) nib(p, 13, { shake: 6, colour: CHALK })
  c.restore()
}

/** Paints one frame. The same drawing every time; `frame` only moves the hand's shake. `box` is where the install box sits. */
export function sketchRoom(canvas, width, height, place, box, frame, sharp) {
  canvas.width = Math.round(width * sharp); canvas.height = Math.round(height * sharp)
  canvas.style.width = `${width}px`; canvas.style.height = `${height}px`
  c = canvas.getContext('2d'); c.scale(sharp, sharp)
  seed = 4242; wobble = frame * 331
  const { r, ballY, sign, signY } = place, cx = width / 2, far = Math.hypot(width, height), unit = Math.max(0.7, Math.min(1.25, r / 120))
  // The dark, washed on in loose strokes.
  c.fillStyle = '#1a1430'; c.fillRect(0, 0, width, height)
  for (let i = 0; i < 90; i++) { const x = R() * width, y = R() * height, a = 80 + R() * 240; fill(oval(x, y, a * 1.7, a * 0.45, -0.5, 24), ['#0e0a1e', '#241a45', '#130e28'][i % 3] + '30') }
  // The title has the orange to itself, but for one beam a shade off it.
  // Light from the ball: a wash, its two edges, and pen strokes running along it.
  for (const [angle, spread, colour] of [[0.3, 0.075, ORANGE], [0.84, 0.055, BLUE], [1.31, 0.06, VIOLET], [1.84, 0.06, BLUE], [2.31, 0.055, VIOLET], [2.86, 0.075, PINK], [-0.17, 0.05, VIOLET], [3.33, 0.05, BLUE]]) {
    const to = (a, d) => [cx + Math.cos(a) * d, ballY + Math.sin(a) * d], fade = c.createRadialGradient(cx, ballY, r, cx, ballY, far * 0.8)
    const lead = colour === ORANGE // see-through orange goes brown on the dark, so it is laid on thicker
    fade.addColorStop(0, lead ? '#eda25ce0' : colour + '98'); fade.addColorStop(0.45, lead ? '#df934f98' : colour + '40'); fade.addColorStop(1, lead ? '#d98a4a38' : colour + '10')
    fill([to(angle, 0), to(angle - spread, far), to(angle + spread, far)], fade)
    for (const s of [-1, 1]) nib(line(...to(angle + s * spread, r * 1.1), ...to(angle + s * spread, far)), 2 * unit, { shake: 2.5, colour: lead ? '#f7c48c' : colour + 'd0' })
    for (let i = 0; i < 16; i++) { const a = angle + (R() - 0.5) * 1.7 * spread, d = r * (1.3 + R() * 5.5); nib(line(...to(a, d), ...to(a, d + r * (0.3 + R() * 0.9))), 1.4 * unit, { shake: 1.2, colour: lead ? '#fbd5a8a0' : colour + '90', taper: 0.4 }) }
  }
  // Flecks of light round the walls, clear of the words, where one can read as a stray mark.
  const fit = (t, high) => Math.min(high, (width * 0.88 * LETTERING[t].high) / LETTERING[t].width)
  const high = fit('Claude Conga', sign), half = (high * LETTERING['Claude Conga'].width) / LETTERING['Claude Conga'].high / 2
  const isOnWords = (x, y) => (Math.abs(x - cx) < half + 24 && y > signY - 24 && y < signY + high + 24) || (x > box.x - 20 && x < box.x + box.w + 20 && y > box.y - 20 && y < box.y + box.h + 78)
  const fleck = (x, y, size, a, colour) => { fill(oval(x - 1.5, y - 1, size * 1.45, size, a, 20), colour + (colour === ORANGE ? 'e0' : '90')); nib(oval(x, y, size * 1.5, size, a, 26), 1.5 * unit, { shake: 1.1, colour }) }
  for (let ring = 0; r * (1.5 + ring * 0.55) < far; ring++) {
    const away = r * (1.5 + ring * 0.55), count = 10 + ring * 4
    for (let i = 0; i < count; i++) {
      const isOn = R() < 0.5, a = ((i + (ring % 2) / 2 + R() * 0.4) / count) * TAU, size = Math.min(13, r * (0.035 + ring * 0.007)), colour = [ORANGE, PINK, BLUE, CHALK, ORANGE, VIOLET, GOLD][Math.floor(R() * 7)]
      if (!isOn) continue
      const x = cx + Math.cos(a) * away, y = ballY + Math.sin(a) * away
      if (x < -20 || y < -20 || x > width + 20 || y > height + 20) continue
      if (isOnWords(x, y)) { R(); continue } // the draw it would have used, so the others stay put
      fleck(x, y, size, a, colour)
    }
  }
  // One in the gap between two beams, left of the ball.
  fleck(Math.max(24, cx - r * 1.95), ballY + r * 1.02, Math.min(13, r * 0.06), 2.6, ORANGE)
  ball(cx, ballY, r)
  words('Claude Conga', cx, signY, high, ORANGE)
  if (box.isOnlyRoom) return // the game puts its own button here
  // The box, ruled by hand.
  const { x, y, w, h } = box, q = 14, corner = (a, b, from) => Array.from({ length: 7 }, (_, i) => [a + Math.cos(from + (i / 6) * (Math.PI / 2)) * q, b + Math.sin(from + (i / 6) * (Math.PI / 2)) * q])
  const edge = [...line(x + q, y, x + w - q, y), ...corner(x + w - q, y + q, -Math.PI / 2), ...line(x + w, y + q, x + w, y + h - q), ...corner(x + w - q, y + h - q, 0), ...line(x + w - q, y + h, x + q, y + h), ...corner(x + q, y + h - q, Math.PI / 2), ...line(x, y + h - q, x, y + q), ...corner(x + q, y + q, Math.PI)]
  edge.push(edge[0])
  fill(edge, '#0a0714'); nib(edge, 3, { shake: 1.6, colour: '#fff' }); nib(edge, 1.2, { shake: 3.4, colour: '#ffffffb0' })
}
