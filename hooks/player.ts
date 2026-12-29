// Plays the music of hooks/groove.ts. picture/sound.html makes each round into a sound file, in a hidden Chrome, and here the files follow one another on the beat.
import type { EngineInterface } from 'claude-code'
import { config } from '../config'
import { forgetGroove, keepGroove, PITCHES, readGroove, S, sceneOf, type Scene } from './groove'
import { ask, findChrome } from './picture'

const BEAT = 60_000 / config.music.mix.bpm, BAR = BEAT * 4, LOOP = BAR * 4
/** One round as sixteen-bit sound in text: four bars that go round, and for each beat what comes after it, fading out. */
type Made = { loop: string; tails: string[] }

/** Whether the player has it on, kept from one time to the next. It is quiet until they turn it on. */
export let isSoundOn = false
let isRead = false
export async function readSound($: EngineInterface) {
  await readGroove($)
  if (isRead) return
  isRead = true
  const kept = await $.store.get('sound').catch(() => undefined) as { isOn?: boolean } | undefined
  if (typeof kept?.isOn === 'boolean') isSoundOn = kept.isOn
}

// ---------- making it
/** On a Mac the app plays any file; elsewhere it takes no more than 1 MB. Both rates give whole groups of three bytes for every beat, so that sound can be cut and joined as text. */
async function form($: EngineInterface) {
  const isMac = /^\/(Applications|Users)\//.test(await findChrome($))
  return isMac ? { rate: 44_100, tail: 4_410, rounds: config.music.rounds } : { rate: 30_000, tail: 3_000, rounds: 1 }
}
const made = new Map<string, Promise<Made>>()
function make($: EngineInterface, scene: Scene): Promise<Made> {
  const key = JSON.stringify(scene), had = made.get(key)
  made.delete(key)
  const mine = had ?? form($).then(({ rate, tail }) => ask($, 'sound.html', { job: 'loops', mix: config.music.mix, rate, tail, scenes: [scene] })).then(files => files[0] as Made)
  made.set(key, mine)
  if (!had) mine.catch(() => made.delete(key))
  if (made.size > 9) made.delete(made.keys().next().value!)
  return mine
}
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
/** The start of a sound file for `long` bytes of sound, in text: 60 bytes, so that the sound can simply follow it. */
function head(long: number, rate: number) {
  const bytes = new Uint8Array(60), view = new DataView(bytes.buffer), text = (at: number, words: string) => { for (let i = 0; i < words.length; i++) bytes[at + i] = words.charCodeAt(i) }
  text(0, 'RIFF'); view.setUint32(4, 52 + long, true); text(8, 'WAVEfmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 2, true)
  view.setUint32(24, rate, true); view.setUint32(28, rate * 4, true); view.setUint16(32, 4, true); view.setUint16(34, 16, true)
  text(36, 'junk'); view.setUint32(40, 8, true); text(52, 'data'); view.setUint32(56, long, true)
  let out = ''
  for (let i = 0; i < 60; i += 3) { const v = bytes[i]! << 16 | bytes[i + 1]! << 8 | bytes[i + 2]!; out += LETTERS[v >> 18]! + LETTERS[v >> 12 & 63]! + LETTERS[v >> 6 & 63]! + LETTERS[v & 63]! }
  return out
}
const wav = (sound: string, rate: number) => ({ base64: head(sound.length / 4 * 3, rate) + sound, mime: 'audio/wav' })

// ---------- playing it
/** What is heard: `began` is when its first bar would have been. */
type Live = { key: string; round: number; began: number }
let live: Live | undefined
/** They want music; it may still be being made. */
let isWanted = false
/** The beat they stopped at: Play picks up from here. */
let rest = 0
let asked = 0
/** Chrome could not make it: it is not tried again until they press something. */
let isBroken = false
const sounding = new Set<AbortController>()
function hush(but?: AbortController) { for (const one of sounding) if (one !== but) { one.abort(); sounding.delete(one) } }

export const isPlayingMusic = () => isWanted
/** For the picture: the round that is heard and where it is in its four bars, or where it stopped. */
export const playhead = (now: number) => live ? { round: live.round, key: live.key, isMoving: true, at: (now - live.began - config.music.lagMs + LOOP) % LOOP } : { round: S.round, key: '', isMoving: false, at: rest * BEAT }

/** For the lights: how hard the kick is hit on each of a bar's sixteen steps in what is heard, and where it is in its four bars. A round without one gets a soft beat. */
export function pulse(now: number) {
  if (!live) return
  const { lanes, levels } = JSON.parse(live.key) as Scene
  return { kicks: (levels[0] && (lanes[0] as { k?: string } | null)?.k) || '4...4...4...4...', at: playhead(now).at }
}

function sound($: EngineInterface, clip: { base64: string; mime: string }) {
  const stop = new AbortController()
  sounding.add(stop)
  $.clock.after(config.music.crossMs, () => { if (sounding.has(stop)) hush(stop) })
  void $.audio.play(clip, { gain: config.music.gain, signal: stop.signal }).catch(() => {}).finally(() => sounding.delete(stop)) // a computer that plays nothing is a quiet one
}

/** Plays the round as it is now: at once from silence, else from the next bar on, or the next beat. */
async function refresh($: EngineInterface, step = BAR) {
  if (!isWanted) return
  const mine = ++asked, scene = sceneOf(), key = JSON.stringify(scene), round = S.round
  if (live?.key === key && live.round === round) return // changed back before anything came of it
  await making
  if (mine !== asked) return
  const work = make($, scene), { rate, rounds } = await form($)
  making = work.catch(() => {})
  const { loop, tails } = await work
  if (mine !== asked || !isWanted) return
  const now = await $.clock.now(), isNew = !!live && live.round !== round
  const at = live ? live.began + Math.ceil((now + config.music.aheadMs - live.began) / step) * step : now + config.music.aheadMs
  const beat = isNew ? 0 : live ? Math.round((at - live.began) / BEAT) % 16 : rest // another round begins with its first bar
  const cut = (beat * loop.length) / 16, clip = wav(loop.slice(cut) + loop.repeat(rounds - 1) + loop.slice(0, cut) + tails[beat]!, rate)
  $.clock.after(Math.max(0, at - (await $.clock.now())), () => {
    if (mine !== asked || !isWanted) return
    const me = live = { key, round, began: at - beat * BEAT }
    // Each file starts as the one before it ends: left to repeat, the app would start it anew with a gap.
    const next = (when: number) => {
      sound($, clip)
      void $.clock.now().then(time => $.clock.after(Math.max(0, when + LOOP * rounds - time), () => { if (live === me) next(when + LOOP * rounds) }))
    }
    next(at)
    $.ui.invalidate('ui.render')
    void warmRounds($, me)
  })
}
let making: Promise<unknown> = Promise.resolve()
function go($: EngineInterface, step?: number) { void refresh($, step).catch(() => { isBroken = true; if (!live) stopMusic(); $.ui.invalidate('ui.render') }) }

/** The other rounds, one after another while this one plays, so that they are there when they are pressed. */
async function warmRounds($: EngineInterface, me: Live) {
  for (let r = 0; r < S.track.length; r++) if (live === me && r !== S.round) await make($, sceneOf(r)).catch(() => {})
}
/** Makes the first round while Play is on show or as the tool opens, so that it is there when they press. */
export function warmMusic($: EngineInterface, isToolUp = false) {
  void readSound($).then(() => { if (isSoundOn || isToolUp) return make($, sceneOf()) }).catch(() => {})
}
export async function startMusic($: EngineInterface) {
  await readSound($)
  if (!isSoundOn || isWanted || isBroken) return
  isWanted = true
  go($)
}
export function stopMusic(now?: number) {
  if (live && now) rest = Math.floor(((now - live.began) % LOOP) / BEAT)
  isWanted = false
  live = undefined
  asked++
  hush()
}
/** Turns it on or off. */
export async function pressSound($: EngineInterface, isOn = !isSoundOn) {
  await readSound($)
  isSoundOn = isOn; isBroken = false
  void $.store.set('sound', { isOn }).catch(() => {})
  if (isOn) return startMusic($)
  stopMusic(await $.clock.now())
}
/** After a change to the groove: keeps it, and plays it, from the next bar on or the next beat. */
export function changed($: EngineInterface, isQuick = false) {
  keepGroove($)
  if (isWanted) go($, isQuick ? BEAT : BAR)
}
/** Another round was picked, so it starts from its first bar. */
export function rewind() { if (!live) rest = 0 }

/** Every note the lead can play, for hearing one as it is put down. */
let lead: { key: string; notes: Promise<string[]>; rate: number } | undefined
export async function warmNotes($: EngineInterface) {
  const { tone, lanes } = sceneOf(), pattern = lanes[5] ?? { n: 'Pulse', d: 0.25 }, scene = { lanes: [null, null, null, null, null, pattern], levels: [0, 0, 0, 0, 0, 0.46], roots: [], chords: [], notes: [], tone }, key = JSON.stringify(scene)
  if (lead?.key === key) return lead
  const { rate } = await form($)
  const mine = lead = { key, rate, notes: ask($, 'sound.html', { job: 'notes', mix: config.music.mix, rate, tail: 0, long: 0.7, pitches: PITCHES, scenes: [scene] }).then(files => files[0] as string[]) }
  mine.notes.catch(() => { if (lead === mine) lead = undefined })
  return mine
}
export async function hear($: EngineInterface, pitch: number) {
  const { notes, rate } = await warmNotes($), note = (await notes)[PITCHES.indexOf(pitch)]
  if (note) await $.audio.play(wav(note, rate), { gain: config.music.gain })
}

/** As on the first day, for a player who is forgotten. */
export function forgetSound() { stopMusic(); isSoundOn = false; isRead = false; rest = 0; forgetGroove() }
