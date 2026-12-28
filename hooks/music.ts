// The house band and its DJ. Every sound is made here from sums: four bars that go round, one track to a pad. The app plays files, not mixes, so the tracks that are on are mixed here into one.
import type { EngineInterface } from 'claude-code'
import { config } from '../config'

const RATE = 22050, BPM = config.music.bpm, STEPS = 64, STEP = Math.round(RATE * 60 / BPM / 4), LONG = STEP * STEPS
export const TRACKS = ['Beat', 'Hats', 'Congas', 'Bass', 'Keys', 'Lead'] as const
export type Track = (typeof TRACKS)[number]
function band(name: Track) {
  const out = new Float32Array(LONG); let luck = 7
  const hiss = () => (luck = luck * 16807 % 2147483647) / 1073741823.5 - 1, hz = (n: number) => 440 * 2 ** ((n - 69) / 12), TAU = Math.PI * 2
  // What runs past the end comes in again at the start, so the loop has no seam.
  const hit = (step: number, secs: number, f: (t: number, i: number) => number) => { const at = Math.round(step * STEP), n = secs * RATE | 0; for (let i = 0; i < n; i++) out[(at + i) % LONG]! += f(i / RATE, i) * Math.min(1, (n - i) / 200) }
  const saw = (t: number, f: number) => { const p = t * f % 1; return 2 * p - 1 }
  if (name === 'Beat') for (let s = 0; s < STEPS; s += 4) {
    hit(s, .32, t => Math.sin(TAU * (46 * t + 9 * (1 - Math.exp(-t * 32)))) * Math.exp(-t * 9) * .95 + (t < .004 ? hiss() * .3 : 0))
    if (s % 8 === 4) { let l = 0; hit(s, .2, t => { const h = hiss(), v = h - l; l = h; return v * .17 * (Math.exp(-t * 22) + (t < .03 ? Math.exp(-(t % .011) * 300) : 0)) }) }
  }
  if (name === 'Hats') for (let s = 0; s < STEPS; s++) { let l = 0; const open = s % 4 === 2, v = open ? .26 : [.1, .06, 0, .09][s % 4]!; hit(s + (s % 2 ? .12 : 0), open ? .16 : .05, t => { const h = hiss(), x = h - l; l = h; return x * v * Math.exp(-t * (open ? 22 : 85)) }) }
  if (name === 'Congas') { // the tumbao: slaps and open tones, a little behind the beat
    const say = 'x.x.S.x.x.x.oo..x.x.S.x.L.x.oo.o'
    for (let s = 0; s < STEPS; s++) { const k = say[s % 32]!; if (k === '.') continue
      const [f, d, v] = { x: [310, 60, .13], S: [420, 45, .42], o: [262, 13, .5], L: [175, 11, .55] }[k as 'x'] as [number, number, number]
      hit(s + .1, .3, t => Math.sin(TAU * f * (t + .012 * (1 - Math.exp(-t * 60)))) * Math.exp(-t * d) * v + hiss() * v * .5 * Math.exp(-t * 220)) }
  }
  const roots = [45, 41, 48, 43], chords = [[57, 60, 64, 67], [57, 60, 65, 69], [55, 60, 64, 71], [55, 59, 62, 69]]
  if (name === 'Bass') for (let b = 0; b < 4; b++) for (const [s, up, long] of [[2, 0, .2], [3, 12, .1], [6, 0, .2], [8.02, 0, .12], [10, 7, .2], [11, 12, .1], [14, 0, .22]] as const) {
    let y = 0; const f = hz(roots[b]! - 12 + up); hit(b * 16 + s, long, t => { y += (saw(t, f) - y) * (.05 + .28 * Math.exp(-t * 18)); return (y * .55 + Math.sin(TAU * f * t) * .4) * Math.min(1, t * 300) }) }
  if (name === 'Keys') for (let b = 0; b < 4; b++) for (const s of [0, 3, 6, 10, 13]) for (const n of chords[b]!) {
    const f = hz(n); hit(b * 16 + s, .3, t => (Math.sin(TAU * f * t) + .5 * Math.sin(TAU * 2 * f * t) + .3 * Math.sin(TAU * 3 * f * t) * Math.exp(-t * 20)) * .1 * Math.exp(-t * 9) * Math.min(1, t * 400)) }
  if (name === 'Lead') for (const [s, n] of [[0, 76], [3, 79], [6, 81], [11, 79], [14, 76], [16, 77], [19, 81], [22, 84], [27, 81], [32, 83], [35, 79], [38, 76], [43, 79], [46, 83], [48, 81], [51, 79], [54, 74], [59, 71]] as const)
    for (const [late, v] of [[0, .15], [3, .06], [6, .025]] as const) { let y = 0; const f = hz(n); hit(s + late, .26, t => { y += (saw(t, f) * .5 + saw(t, f * 1.006) * .5 - y) * (.08 + .4 * Math.exp(-t * 10)); return y * v * Math.exp(-t * 6) * Math.min(1, t * 300) }) }
  return out
}
const made: Partial<Record<Track, Float32Array>> = {}

/** The tracks that are on, as a sound file of `rounds` times four bars that begins `from` samples in. A little more than that is there to fade out under what comes next. */
export function mix(tracks: readonly Track[], rounds: number, from = 0): Uint8Array {
  const all = new Float32Array(LONG)
  for (const track of tracks) { const one = (made[track] ??= band(track)); for (let i = 0; i < LONG; i++) all[i]! += one[i]! }
  const soft = new Int16Array(LONG).map((_, i) => Math.round(Math.tanh(all[i]! * 0.8) * 30000)) // loud together never cracks
  const tail = RATE / 10 | 0, long = LONG * rounds + tail, bytes = new Uint8Array(44 + long * 2), head = new DataView(bytes.buffer), out = new Int16Array(bytes.buffer, 44)
  const text = (at: number, words: string) => { for (let i = 0; i < words.length; i++) bytes[at + i] = words.charCodeAt(i) }
  text(0, 'RIFF'); head.setUint32(4, 36 + long * 2, true); text(8, 'WAVEfmt '); head.setUint32(16, 16, true); head.setUint16(20, 1, true); head.setUint16(22, 1, true)
  head.setUint32(24, RATE, true); head.setUint32(28, RATE * 2, true); head.setUint16(32, 2, true); head.setUint16(34, 16, true); text(36, 'data'); head.setUint32(40, long * 2, true)
  for (let at = 0, i = from % LONG; at < long; i = 0) { const part = soft.subarray(i, Math.min(LONG, i + long - at)); out.set(part, at); at += part.length }
  for (let i = 0; i < tail; i++) out[long - 1 - i] = out[long - 1 - i]! * i / tail
  return bytes
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
function base64(bytes: Uint8Array) {
  const parts: string[] = []
  for (let from = 0; from < bytes.length; from += 24_576) {
    let text = ''
    for (let i = from; i < Math.min(bytes.length, from + 24_576); i += 3) {
      const a = bytes[i]!, b = bytes[i + 1], c = bytes[i + 2]
      text += LETTERS[a >> 2]! + LETTERS[((a & 3) << 4) | ((b ?? 0) >> 4)]! + (b === undefined ? '=' : LETTERS[((b & 15) << 2) | ((c ?? 0) >> 6)]!) + (c === undefined ? '=' : LETTERS[c & 63]!)
    }
    parts.push(text)
  }
  return parts.join('')
}

/** What the player has on, kept from one time to the next. It is quiet until they turn it on. */
export let isSoundOn = false
let on: Track[] = [...config.music.first] as Track[]
export const isTrackOn = (track: Track) => on.includes(track)
let isRead = false
export async function readSound($: EngineInterface) {
  if (isRead) return
  isRead = true
  const kept = await $.store.get('sound').catch(() => undefined) as { isOn?: boolean; tracks?: string[] } | undefined
  if (typeof kept?.isOn === 'boolean') isSoundOn = kept.isOn
  if (Array.isArray(kept?.tracks)) on = TRACKS.filter(t => kept.tracks!.includes(t))
}
function keepSound($: EngineInterface) { void $.store.set('sound', { isOn: isSoundOn, tracks: on }).catch(() => {}) }

/** What is meant to play; `began` is when its four bars first began. */
let playing: { began: number } | undefined
/** Every file the app is playing. */
const sounding = new Set<AbortController>()
export const isPlayingMusic = () => !!playing && on.length > 0
function hush(but?: AbortController) {
  for (const one of sounding) if (one !== but) { one.abort(); sounding.delete(one) }
}

/** Starts the music where it would be by now, or changes what plays without losing the beat. */
async function play($: EngineInterface, began?: number) {
  const mine = playing = { began: began ?? 0 }
  if (began === undefined) mine.began = await $.clock.now()
  if (!on.length) return hush()
  const next = async () => {
    if (playing !== mine) return
    for (const track of on) made[track] ??= band(track) // the slow part, once for each
    // Made for a moment a little ahead, and started then: so it lands on the beat of what plays already.
    const at = (await $.clock.now()) + config.music.aheadMs, clip = base64(mix(on, config.music.rounds, Math.round(((at - mine.began) / 1000) * RATE)))
    $.clock.after(Math.max(0, at - (await $.clock.now())), () => {
      if (playing !== mine) return
      const stop = new AbortController()
      sounding.add(stop)
      // Each file starts as the one before it ends: left to repeat, the app would start it anew with a gap.
      $.clock.after((LONG * config.music.rounds * 1000) / RATE - config.music.aheadMs, () => void next())
      $.clock.after(config.music.crossMs, () => { if (sounding.has(stop)) hush(stop) })
      void $.audio.play({ base64: clip, mime: 'audio/wav' }, { gain: config.music.gain, signal: stop.signal }).catch(() => {}).finally(() => sounding.delete(stop)) // a computer that plays nothing is a quiet one
    })
  }
  await next()
}
/** Makes the first tracks while Play is on show or as the deck opens, one at a time, so that the press itself has nothing slow to do. */
let isWarm = false
export function warmMusic($: EngineInterface, isDeckUp = false) {
  void readSound($).then(() => {
    if (isWarm || !(isSoundOn || isDeckUp)) return
    isWarm = true
    on.forEach((track, i) => $.clock.after(300 + i * 400, () => { made[track] ??= band(track) }))
  })
}
export async function startMusic($: EngineInterface) {
  await readSound($)
  if (isSoundOn && !playing) await play($)
}
export function stopMusic() {
  playing = undefined
  hush()
}
export async function pressSound($: EngineInterface) {
  await readSound($)
  isSoundOn = !isSoundOn
  keepSound($)
  if (!isSoundOn) return stopMusic()
  if (!on.length) on = [...config.music.first] as Track[]
  await startMusic($)
}
export async function pressTrack($: EngineInterface, track: Track) {
  await readSound($)
  // From silence a pad plays alone: the ones that were on before are not lit then.
  on = !isSoundOn ? [track] : on.includes(track) ? on.filter(t => t !== track) : TRACKS.filter(t => t === track || on.includes(t))
  isSoundOn = true
  keepSound($)
  await play($, playing?.began)
}
/** As on the first day, for a player who is forgotten. */
export function forgetSound() { stopMusic(); isSoundOn = false; on = [...config.music.first] as Track[]; isRead = false }
