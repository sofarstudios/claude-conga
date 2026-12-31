// The first minute, on the desktop: Play, the name, in line, your turn. The disco room is in layers, starter/room-*.svg, and each step has a place for every layer.
// All of it moves on the press, with no easing in, and comes to rest softly.
import { config } from '../config'
import { haloOf, inHalo } from './layout'

/** 0 Play, 1 the name for whoever has none, 2 the lobby: only with a queue. With none, the button on 0 or 1 says Loading and the turn itself is next, another screen with nothing in between. */
export type Step = 0 | 1 | 2
type Place = { x: number; y: number; k: number; o?: number }
export type Layer = 'beams' | 'glow' | 'flecks' | 'flecks-2' | 'ball' | 'name-1' | 'name-2'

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
  const at = (layer: Layer, step: Step): Place => layer === 'beams' || layer === 'glow' ? beamsAt(step)
    : layer === 'flecks' || layer === 'flecks-2' ? { ...beamsAt(0), y: beamsAt(0).y + down[step]! * u, k: fleckK }
    : layer === 'ball' ? { x: mid - BALL.x * size[step]!, y: ballAt[step]! - BALL.y * size[step]!, k: size[step]! }
    : sign(step, layer === 'name-1' ? 0 : 1)
  // Get In Line is as big as Play and where Play was, so that one turns into the other; the name is just above it.
  const button = { width: Math.round(204 * c), height: Math.round(44 * c) }, playTop = 530 * u + spare * 0.4, gap = 12 * c, headHigh = Math.round(34 * c)
  return {
    at, u,
    play: { ...button, top: playTop },
    own: button, // in the lobby, at the bottom: every orange button is the same size
    who: { top: playTop - button.height - gap - headHigh, gap },
    // In the lobby where they are in line stands right above where Start comes later. Who is drawing, and for how long, is a small thing right under the ball.
    line: { top: playTop - 26 * u - 42 * u - 150 * u, width, height: Math.round(300 * u) },
    card: { most: Math.round(width * 0.88), height: Math.round(28 * c), top: ballAt[2]! + 128 * size[2]! + 14 * u },
    ball: (step: Step) => { const r = 128 * size[step]!; return { x: mid - r, y: ballAt[step]! - r, size: 2 * r } },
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

// ---------- in time with the music
/** What the lights go by: how hard the kick is hit on each of a bar's sixteen steps, and where the music is as the picture is made, in ms. `beat` changes when the beat has moved. */
export type Pulse = { kicks: string; at: number; beat: number }
const BEAT = 60_000 / config.music.mix.bpm, BAR = BEAT * 4
const since = (at: number, long: number) => `${(-(at % long) / 1000).toFixed(3)}s`
/** The beams once more and brighter, over themselves: they swell with each kick and sink back until the next, never all at once, or it is a strobe. */
export function glowing(source: string, { kicks, at }: Pulse) {
  const { peak, riseMs, fadeMs } = config.lights, step = BAR / 16, hits = [...kicks].map((v, i) => [i * step, Number(v) / 9] as const).filter(([, v]) => v)
  // Halfway up as the kick is heard.
  const swell = (ms: number) => { const since = (ms + riseMs / 2 + BAR) % BAR; return since < riseMs ? (1 - Math.cos((Math.PI * since) / riseMs)) / 2 : Math.exp((riseMs - since) / fadeMs) }
  const level = (ms: number) => peak * Math.max(0, ...hits.map(([from, v]) => v * swell(ms - from)))
  return source.replace('<style>', `<style>image{opacity:0;animation:p ${BAR}ms linear ${since(at, BAR)} infinite}@keyframes p{${Array.from({ length: 65 }, (_, i) => `${n(i / 0.64)}%{opacity:${n(level((i / 64) * BAR))}}`).join('')}}@media(prefers-reduced-motion:reduce){image{animation:none}}`)
}
/** What wobbles does it on the beat: the pen lines round a button take turns, one to a beat, and the line round the field bends for two beats at a time. */
export const swaying = (source: string, { at }: Pulse) => source
  .replace('animation:f .9s step-end infinite}.f1{animation-delay:-.6s}.f2{animation-delay:-.3s}', `animation:f ${BEAT * 3}ms step-end ${since(at, BEAT * 3)} infinite}.f1{animation-delay:${since(at + BEAT * 2, BEAT * 3)}}.f2{animation-delay:${since(at + BEAT, BEAT * 3)}}`)
  .replace('animation:f 3.6s ease-in-out infinite', `animation:f ${BEAT * 6}ms ease-in-out ${since(at, BEAT * 6)} infinite`)
/** The flecks of light in one of their three places for each beat. */
export const hopping = (source: string, { at }: Pulse) =>
  source.replace('</style>', `@media(prefers-reduced-motion:no-preference){${[0, 2, 1].map((late, i) => `.f${i}{animation-duration:${BEAT * 3}ms;animation-delay:${since(at + late * BEAT, BEAT * 3)}}`).join('')}}</style>`)

// ---------- a clock that runs by itself
const clock = (left: number) => `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
/** Counts down to nought inside a picture, from `ms` as it is shown: every second has its own words, shown in turn. `draw` puts them where they go. */
export function ticking(ms: number, draw: (words: string) => string) {
  const left = Math.min(420, Math.max(0, Math.ceil(ms / 1000)))
  if (!left) return draw(clock(0))
  return `<style>.t{visibility:hidden;animation:t ${left}s step-end 1}@keyframes t{0%{visibility:visible}${(100 / left).toFixed(4)}%,to{visibility:hidden}}.z{visibility:hidden;animation:z 0s ${left}s forwards}@keyframes z{to{visibility:visible}}</style>`
    + Array.from({ length: left }, (_, i) => `<g class="t" style="animation-delay:${i}s">${draw(clock(left - i))}</g>`).join('') + `<g class="z">${draw(clock(0))}</g>`
}
/** Paper as big as the picture is made, from the one tile of it in starter/paper.svg. */
export const paperSvg = (tile: string) => `<svg xmlns="http://www.w3.org/2000/svg"><pattern id="paper" width="400" height="400" patternUnits="userSpaceOnUse">${tile}</pattern><rect width="100%" height="100%" fill="url(#paper)"/></svg>`
/** On the page at the end of the line, in handwriting: who is drawing there, and for how long yet. `halo` where that is not bare, as in `handNote`. */
export function drawingNote(words: string, ms: number | undefined, width: number, height: number, colour: string, halo?: string) {
  const size = Math.min(34, width / (words.length * 0.62)), text = (y: number, k: number, said: string) => `<text x="${n(width / 2)}" y="${n(y + 20)}" text-anchor="middle" font-size="${n(size * k)}">${said.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${halo ? haloOf(halo) : ''}<g ${halo ? inHalo(halo) : ''} font-family="Bradley Hand, Segoe Print, Noteworthy, Comic Neue, cursive" font-weight="700" fill="${colour}">${text(size, 1, words)}${ms === undefined ? '' : ticking(ms, said => text(size * 2.5, 1.25, said))}</g></svg>`
}
