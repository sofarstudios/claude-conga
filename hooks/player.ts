// Plays the music of hooks/groove.ts. picture/sound.html makes each round into a sound file, in a hidden Chrome, and here the files follow one another on the beat.
import type { EngineInterface } from 'claude-code'
import { config } from '../config'
import { forgetGroove, guest, keepGroove, nextRound, readGroove, roundAt, S, sceneOf, type Scene } from './groove'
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
/** On a Mac the app plays any file; elsewhere it takes no more than 1 MB. Both rates give whole groups of three bytes for every beat, so that sound can be cut and joined as text. A file is once round: then another round always begins where a file ends by itself, and nothing is cut off with a pop. */
async function form($: EngineInterface) {
  const isMac = /^\/(Applications|Users)\//.test(await findChrome($))
  return isMac ? { rate: 44_100, tail: 4_410 } : { rate: 30_000, tail: 3_000 }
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
/** What is heard: `began` is when its first bar would have been. Pictures go by it, so it is always when the sound really came. */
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
/** For the picture: the round that is heard and where it is in its four bars, or where it stopped. `beat` changes only when the beat falls elsewhere than before: then what goes by it is drawn anew. */
export const playhead = (now: number) => live ? { round: live.round, key: live.key, isMoving: true, at: (now - live.began - config.music.lagMs + 2 * LOOP) % LOOP, beat: Math.round(live.began % LOOP) } : { round: roundAt(), key: '', isMoving: false, at: rest * BEAT, beat: 0 }

/** For the lights and all that wobbles: how hard the kick is hit on each of a bar's sixteen steps in what is heard, and where it is in its four bars. A round without one gets a soft beat, and so does silence: it is always a party. */
export function pulse(now: number) {
  const { lanes, levels } = live ? JSON.parse(live.key) as Scene : { lanes: [], levels: [] }
  return { kicks: (levels[0] && (lanes[0] as { k?: string } | null)?.k) || '4...4...4...4...', ...(live ? { at: playhead(now).at, beat: playhead(now).beat } : { at: now % LOOP, beat: -1 }) }
}

/** Whether somebody is at the desk. While nobody is, the rounds follow one another by themselves. */
let isTaken = () => false
export function setDesk(is: () => boolean) { isTaken = is }

function sound($: EngineInterface, clip: { base64: string; mime: string }) {
  const stop = new AbortController()
  sounding.add(stop)
  $.clock.after(config.music.crossMs, () => { if (sounding.has(stop)) hush(stop) })
  void $.audio.play(clip, { gain: config.music.gain, signal: stop.signal }).catch(() => {}).finally(() => sounding.delete(stop)) // a computer that plays nothing is a quiet one
}

/** How late a sound may start and still be said to be on time. */
const LATE = 50
/** When something else comes in, once that is set. Should that be just as a round ends, the round is not started again: the two would sound together for a moment, with a pop. */
let due: number | undefined
/** Plays the round as it is now: at once from silence, else from the next bar on, or the next beat. Another round always waits until this one has gone round. */
async function refresh($: EngineInterface, step = BAR) {
  if (!isWanted) return
  due = undefined
  const mine = ++asked, scene = sceneOf(), key = JSON.stringify(scene), round = roundAt()
  if (live?.key === key && live.round === round) return // changed back before anything came of it
  await making
  if (mine !== asked) return
  const work = make($, scene), { rate } = await form($)
  making = work.catch(() => {})
  const { loop, tails } = await work
  if (mine !== asked || !isWanted) return
  const now = await $.clock.now(), isNew = !!live && live.round !== round, each = isNew ? LOOP : step
  const at = live ? live.began + Math.ceil((now + config.music.aheadMs - live.began) / each) * each : now + config.music.aheadMs
  const isAtEnd = !!live && Math.round(at - live.began) % LOOP === 0
  due = live ? at : undefined
  const beat = isNew ? 0 : live ? Math.round((at - live.began) / BEAT) % 16 : rest // another round begins with its first bar
  const cut = (beat * loop.length) / 16, clip = wav(loop.slice(cut) + loop.slice(0, cut) + tails[beat]!, rate)
  $.clock.after(Math.max(0, at - (await $.clock.now())), async () => {
    if (mine !== asked || !isWanted) return
    const late = (await $.clock.now()) - at
    if (mine !== asked || !isWanted) return
    if (live && !isAtEnd && late > LATE) return go($, step) // the moment has passed: the next one, instead of running after it
    due = undefined
    const from = live && late <= LATE ? at : at + Math.max(0, late), me = live = { key, round, began: from - beat * BEAT }
    // Each file starts as the one before it ends: left to repeat, the app would start it anew with a gap.
    const next = (when: number) => {
      sound($, clip)
      const again = async () => {
        const over = (await $.clock.now()) - when - LOOP
        if (live !== me) return
        if (over > LATE) { me.began += over; $.ui.invalidate('ui.render') } // the computer was busy or asleep: the dancer goes by what is heard
        next(when + LOOP + (over > LATE ? over : 0))
      }
      void $.clock.now().then(time => $.clock.after(Math.max(0, when + LOOP - time), () => (due !== undefined && Math.abs(due - when - LOOP) < BEAT / 2 ? $.clock.after(BEAT, () => { if (live === me) void again() }) : void again())))
    }
    next(from)
    $.ui.invalidate('ui.render')
    goOn($, me, 0)
    void warmRounds($, me)
  })
}
/** Counts how often a round has gone round with nobody at the desk, and has the next one ready for when it is over. */
function goOn($: EngineInterface, me: Live, times: number) {
  void $.clock.now().then(now => {
    const end = me.began + Math.floor((now + SOON + 50 - me.began) / LOOP + 1) * LOOP
    $.clock.after(Math.max(0, end - SOON - now), () => {
      if (live !== me) return
      const gone = isTaken() ? 0 : times + 1
      if (gone < config.music.times || roundAt() !== me.round) return goOn($, me, gone)
      nextRound()
      go($)
      goOn($, me, gone - 1) // this one is over once the next is heard
    })
  })
}
const SOON = 1200
let making: Promise<unknown> = Promise.resolve()
function go($: EngineInterface, step?: number) { void refresh($, step).catch(() => { isBroken = true; if (!live) stopMusic(); $.ui.invalidate('ui.render') }) }

/** The other rounds, the next one first, while this one plays, so that they are there when they are wanted. */
async function warmRounds($: EngineInterface, me: Live) {
  for (let i = 1; i < S.track.length; i++) if (live === me && !guest) await make($, sceneOf((me.round + i) % S.track.length)).catch(() => {})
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
/** After a change to the groove: keeps it, and plays it, from the next bar on or the next beat; another round when this one has gone round. */
export function changed($: EngineInterface, isQuick = false) {
  keepGroove($)
  if (isWanted) go($, isQuick ? BEAT : BAR)
}
/** What is to be heard has changed by someone else's hand: nothing of the player's own has. */
export function follow($: EngineInterface) { if (isWanted) go($) }
/** Another round was picked, so it starts from its first bar. */
export function rewind() { if (!live) rest = 0 }

/** As on the first day, for a player who is forgotten. */
export function forgetSound() { stopMusic(); isSoundOn = false; isRead = false; rest = 0; forgetGroove() }
