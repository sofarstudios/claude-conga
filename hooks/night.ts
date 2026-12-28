// The first minute, on the desktop: Play, the name, in line, your turn. The disco room is in layers, starter/room-*.svg, and each step has a place for every layer.
// All of it moves on the press, with no easing in, and comes to rest softly.
import { config } from '../config'
import { clubButton, rounded } from './club'

/** 0 Play, 1 the name for whoever has none, 2 the lobby: only with a queue. With none, the button on 0 or 1 says Loading and the turn itself is next, another screen with nothing in between. */
export type Step = 0 | 1 | 2
type Place = { x: number; y: number; k: number; o?: number }
export type Layer = 'beams' | 'flecks' | 'ball' | 'name-1' | 'name-2'

/** The room's picture and the ball's own: how big they are, and where in each the ball's middle is. */
const ROOM = { width: 1190, height: 2200, x: 595, y: 186 }, BALL = { width: 320, height: 332, x: 160, y: 186 }, SIGN = { width: 640, height: 140 }
/** All below is for a panel of this size, and grows and shrinks with the panel. */
const PANEL = { width: 528, height: 720, least: 640 }

const n = (v: number) => String(Math.round(v * 100) / 100)

/** Where everything goes in a panel this big, in its own pixels. */
export function nightLayout(width: number, height: number) {
  const u = Math.min(1.6, width / PANEL.width, height / PANEL.least), spare = Math.max(0, height - PANEL.height * u), mid = width / 2, c = Math.max(u, 0.85) // what is read and pressed never gets very small
  const ballAt = [121 * u, 107 * u, 67 * u], size = [0.648, 0.625, 0.477].map(k => k * u) // of the ball: only a nudge for the name, and to its place once in line
  const beamsAt = (step: Step): Place => { // they always come out of the ball's middle, and always reach every edge
    const y = ballAt[step]!, k = Math.max(size[step]!, width / ROOM.width, (height - y) / (ROOM.height - ROOM.y)); return { x: mid - ROOM.x * k, y: y - ROOM.y * k, k }
  }
  const titleTop = [246 * u + spare * 0.18, 228 * u + spare * 0.16, 200 * u + spare * 0.16], titleK = [0.65, 0.6, 0.57].map(k => k * u)
  const sign = (step: Step, line: 0 | 1): Place => ({ x: mid - (SIGN.width / 2) * titleK[step]!, y: titleTop[step]! + line * 131 * titleK[step]!, k: titleK[step]!, o: step < 2 ? 1 : 0 })
  const fleckK = beamsAt(0).k, down = [0, 9, 26] // the lights sink a little as the ball goes up
  const at = (layer: Layer, step: Step): Place => layer === 'beams' ? beamsAt(step)
    : layer === 'flecks' ? { ...beamsAt(0), y: beamsAt(0).y + down[step]! * u, k: fleckK }
    : layer === 'ball' ? { x: mid - BALL.x * size[step]!, y: ballAt[step]! - BALL.y * size[step]!, k: size[step]! }
    : sign(step, layer === 'name-1' ? 0 : 1)
  // Get In Line is as big as Play and where Play was, so that one turns into the other; the name is just above it.
  const button = { width: Math.round(204 * c), height: Math.round(44 * c) }, playTop = 530 * u + spare * 0.4, gap = 12 * c, headHigh = Math.round(34 * c)
  return {
    at, u,
    play: { ...button, top: playTop },
    own: { width: Math.round(Math.min(320 * c, width * 0.88)), height: Math.round(64 * c), top: playTop - 10 * c }, // in the lobby, where Start comes later: the biggest button there is
    who: { top: playTop - button.height - gap - headHigh, gap },
    line: { top: 176 * u + spare * 0.12, width, height: Math.round(300 * u) }, // in the lobby: where they are in line, between the ball and the button
    head: { width: button.width, height: headHigh },
    field: button,
    pen: Math.max(1, Math.round(14 * u) / 10),
    corner: Math.round(14 * Math.min(1, u)),
  }
}

const moved = ({ x, y, k, o = 1 }: Place) => `transform:translate(${n(x)}px,${n(y)}px) scale(${Math.round(k * 1e5) / 1e5});opacity:${o}`

/** A layer in a picture as big as the panel. Given `from`, it goes from there to its place as soon as it is shown. */
export function layerSvg(source: string, to: Place, from: Place | undefined, width: number, height: number) {
  const [, w, h] = /viewBox="0 0 (\d+) (\d+)"/.exec(source) ?? []
  const move = from ? `@keyframes go{from{${moved(from)}}}.go{animation:go ${config.goMs}ms cubic-bezier(.33,1,.68,1)}@media(prefers-reduced-motion:reduce){.go{animation:none}}` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><style>.go{${moved(to)}}${move}</style><g class="go">${source.replace('<svg ', `<svg width="${w}" height="${h}" `)}</g></svg>`
}

/** The room out of focus, behind the blurred drawing above; it goes when that does, see `clearing`. One blur over another with a soft edge between has no seam, so nothing is ever joined up. */
export function blurSvg(source: string, width: number, height: number) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${source.replace('<svg ', `<svg width="${width}" height="${height}" `)}</svg>`
}

/** The room out of focus with the blurred drawing over it, as one picture that dissolves `waitMs` after it is shown. Were each to go by itself, the dark room would show through the drawing halfway. */
export function clearing(room: string, haze: string, at: { x: number; y: number }, width: number, height: number, ms: number, waitMs: number) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><style>.o{animation:o ${ms}ms ease-in-out ${waitMs}ms forwards}@keyframes o{to{opacity:0}}</style><g class="o">${room}${haze.replace('<svg ', `<svg x="${n(at.x)}" y="${n(at.y)}" `)}</g></svg>`
}

/** A picture that dissolves into view where it is, or out of it. */
export const fading = (source: string, way: 'in' | 'out', waitMs = 0) =>
  source.replace('>', `><style>svg{animation:fade ${Math.round(config.goMs * (way === 'in' ? 0.7 : 0.45))}ms linear ${waitMs}ms both}@keyframes fade{${way === 'in' ? 'from' : 'to'}{opacity:0}}</style>`)

// ---------- the buttons over everything: a white line by a hand that is never quite still
const LINE = '.f{visibility:hidden;animation:f .9s step-end infinite}.f1{animation-delay:-.6s}.f2{animation-delay:-.3s}@keyframes f{0%{visibility:visible}34%{visibility:hidden}}'
function pill(width: number, height: number, inside: string, style = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><style>${LINE}${style}@media(prefers-reduced-motion:reduce){.f,.a{animation:none!important}.f0{visibility:visible}}</style>`
    + `<path d="${rounded(width, height, 0, 1)}" fill="#0e0820" fill-opacity=".7"/><g fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${[0, 1, 2].map(i => `<path class="f f${i}" d="${rounded(width, height, 1, 1 + i * 2.3)}"/>`).join('')}</g>${inside}</svg>`
}
const words = (text: string, width: number, height: number, colour = '#fff') => `<text x="${width / 2}" y="${height / 2 + 5}" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="14" fill="${colour}">${text}</text>`

/** A speaker, 52 by 52, whose arcs move in time while there is music. */
export function soundButton(isPlaying: boolean) {
  const arcs = ['M32 22.3q3 3.7 0 7.4', 'M35.5 19.2q5.4 6.8 0 13.6', 'M39 16.2q7.7 9.8 0 19.6'].map((d, i) => `<path class="a" style="animation-delay:${i * 0.12}s" d="${d}"/>`).join('')
  const beat = Math.round((120_000 / config.music.bpm)) // it comes round every second beat
  return pill(52, 52, `<g fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 23.5h4.6l6.4-5.6v16.2l-6.4-5.6h-4.6Z" fill="#fff"/>${arcs}</g>`,
    isPlaying ? `.a{opacity:.8;animation:a ${beat}ms linear infinite}@keyframes a{0%{opacity:.2}12%{opacity:1}55%{opacity:.75}to{opacity:.2}}` : '.a{opacity:.22}')
}

/** One of the DJ's pads: lit while its track plays. */
export const padButton = (text: string, colour: string, isOn: boolean, width: number, height: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect x="2" y="2" width="${width - 4}" height="${height - 4}" rx="12" fill="${isOn ? colour : '#0e0820'}" fill-opacity="${isOn ? 0.4 : 0.85}" stroke="${colour}" stroke-width="${isOn ? 3 : 2}"/>${words(text, width, height, isOn ? '#fff' : colour)}</svg>`
