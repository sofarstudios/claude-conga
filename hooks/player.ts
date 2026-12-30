// Plays the music of hooks/groove.ts. picture/sound.html makes each round into a sound file, in a hidden Chrome, and here the files follow one another on the beat.
import type { EngineInterface } from 'claude-code'
import { config } from '../config'
import { forgetGroove, guest, nextRound, roundAt, S, sceneOf, type Scene } from './groove'
import { dataDir } from './files'
import { ask, findChrome, whenIdle } from './picture'

const BEAT = 60_000 / config.music.mix.bpm, BAR = BEAT * 4
export const LOOP = BAR * 4
/** One round as sixteen-bit sound in text: four bars that go round, and for each beat what comes after it, fading out. */
type Made = { loop: string; tails: string[] }

/** Whether the player has it on, kept from one time to the next. */
export let isSoundOn = config.music.isOn
let isRead = false
export async function readSound($: EngineInterface) {
  if (isRead) return
  isRead = true
  const kept = await $.store.get('sound').catch(() => undefined) as { isOn?: boolean } | undefined
  if (typeof kept?.isOn === 'boolean') isSoundOn = kept.isOn
}

// ---------- making it
/** On a Mac the app plays any file; elsewhere it takes no more than 1 MB. Both rates give whole groups of three bytes for every beat, so that sound can be cut and joined as text. A file is a whole number of rounds: then another always begins where a file ends by itself, and nothing is cut off with a pop. */
async function form($: EngineInterface) {
  const isMac = /^\/(Applications|Users)\//.test(await findChrome($))
  return isMac ? { rate: 44_100, tail: 4_410 } : { rate: 30_000, tail: 3_000 }
}
/** What a sound depends on, short: all that is in it, and the page that makes it. */
export function idOf(page: string, rate: number, key: string) {
  let sum = 2166136261
  for (const text of [page, String(rate), JSON.stringify(config.music.mix), key]) for (let i = 0; i < text.length; i++) sum = Math.imul(sum ^ text.charCodeAt(i), 16777619) >>> 0
  return `${sum.toString(36)}-${page.length}`
}
/** The first bank is what everyone hears first, so it is not made while they wait. As it comes with the game it is in starter/ (for a Mac; make it anew when the first round or picture/sound.html changes, or it is passed over); elsewhere it is made once and kept beside the drawings. The file is the four bars, then the sixteen tails, as they are. */
async function firstBank($: EngineInterface, scene: Scene, key: string): Promise<Made> {
  const { rate, tail } = await form($), id = idOf(await $.fs.read(`${$.plugin.root}/picture/sound.html`).catch(() => ''), rate, key), own = `${await dataDir($)}/ahead`
  const long = rate * LOOP / 1000 * 4 / 3 * 4, short = tail * 4 / 3 * 4 // in text
  for (const dir of [`${$.plugin.root}/starter`, own]) {
    if (await $.fs.read(`${dir}/first-bank.txt`).catch(() => '') !== id) continue
    const all = await $.fs.read(`${dir}/first-bank.pcm`, { as: 'bytes' }).then(file => file.base64).catch(() => '')
    if (all.length === long + 16 * short) return { loop: all.slice(0, long), tails: Array.from({ length: 16 }, (_, i) => all.slice(long + i * short, long + (i + 1) * short)) }
  }
  const its = await ofChrome($, scene)
  void (async () => {
    await $.fs.write(`${own}/first-bank.txt`, '')
    await $.fs.write(`${own}/first-bank.pcm`, { base64: its.loop + its.tails.join('') })
    await $.fs.write(`${own}/first-bank.txt`, id)
  })().catch(() => {})
  return its
}
async function ofChrome($: EngineInterface, scene: Scene): Promise<Made> {
  const { rate, tail } = await form($)
  return (await ask($, 'sound.html', { job: 'loops', mix: config.music.mix, rate, tail, scenes: [scene] }))[0] as unknown as Made
}
const FIRST = JSON.stringify(sceneOf(0)) // before anyone changes anything
const made = new Map<string, Promise<Made>>()
/** The same once they are there. */
const ready = new Map<string, Made>()
function make($: EngineInterface, scene: Scene): Promise<Made> {
  const key = JSON.stringify(scene), had = made.get(key)
  made.delete(key)
  const mine = had ?? (key === FIRST ? firstBank($, scene, key) : ofChrome($, scene))
  made.set(key, mine)
  if (!had) mine.then(it => { if (made.get(key) === mine) ready.set(key, it) }, () => made.delete(key))
  if (made.size > 9) { const old = made.keys().next().value!; made.delete(old); ready.delete(old) }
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
const bytesOf = (text: string) => { const out = new Uint8Array(text.length / 4 * 3); for (let i = 0, j = 0; i < text.length; i += 4) { const v = LETTERS.indexOf(text[i]!) << 18 | LETTERS.indexOf(text[i + 1]!) << 12 | LETTERS.indexOf(text[i + 2]!) << 6 | LETTERS.indexOf(text[i + 3]!); out[j++] = v >> 16; out[j++] = v >> 8 & 255; out[j++] = v & 255 } return out }
/** One round with what still rings of the round before it laid over its start, as when two files follow one another. */
function after(tail: string, loop: string) {
  const over = bytesOf(tail), under = bytesOf(loop.slice(0, tail.length)), a = new DataView(over.buffer), b = new DataView(under.buffer), out: string[] = []
  for (let i = 0; i + 1 < under.length; i += 2) b.setInt16(i, Math.max(-32768, Math.min(32767, a.getInt16(i, true) + b.getInt16(i, true))), true)
  for (let i = 0; i < under.length; i += 3) { const v = under[i]! << 16 | under[i + 1]! << 8 | under[i + 2]!; out.push(LETTERS[v >> 18]! + LETTERS[v >> 12 & 63]! + LETTERS[v >> 6 & 63]! + LETTERS[v & 63]!) }
  return out.join('') + loop.slice(tail.length)
}
const wav = (sound: string, rate: number) => ({ base64: head(sound.length / 4 * 3, rate) + sound, mime: 'audio/wav' })

// ---------- playing it
/** What is heard: `began` is when its first bar would have been. Pictures go by it, so it is always when the sound really came. */
type Live = { key: string; round: number; began: number; /** How often this round has gone round since it began, or since the DJ last touched anything. */ times: number }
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

/** Whether somebody is at the desk, and what to do when the rounds have moved on by themselves. */
let isTaken = () => false, moved = () => {}
export function setDesk(is: () => boolean, onMoved: () => void) { isTaken = is; moved = onMoved }
/** The DJ did something since the rounds last moved on by themselves, so this one is theirs and stays longer. */
let isChosen = false
/** The DJ came to the desk or did something there: the round starts counting again. */
export function touch() { isChosen = true; if (live) live.times = 0 }
/** How often a round goes round before the next one comes. */
const turns = () => (isChosen && isTaken() ? config.dj.times : config.music.times)
/** On to the next round, with nobody having asked for it. */
export function moveOn() { isChosen = false; nextRound(); moved() }

/** The app needs a moment before a file is heard, so one that is cut off goes on until then, or there would be a silence. One that ends by itself is left to. */
function sound($: EngineInterface, clip: { base64: string; mime: string }, isCut: boolean) {
  const stop = new AbortController(), before = [...sounding]
  sounding.add(stop)
  if (isCut) $.clock.after(config.music.lagMs + config.music.crossMs, () => { for (const one of before) { one.abort(); sounding.delete(one) } })
  void $.audio.play(clip, { gain: config.music.gain, signal: stop.signal }).catch(() => {}).finally(() => sounding.delete(stop)) // a computer that plays nothing is a quiet one
}

/** The rounds that go in one file, from the one now heard: the app cannot start a file exactly when the last one ends, so the fewer there are the better. Up to where the next round is not made yet. */
type Part = { key: string; round: number; made: Made; times: number }
function partsFrom(first: Part, most: number) {
  const parts = [first]
  let stays = turns() // for the round that is on; those that come by themselves stay the shorter time
  while (parts.length < most) {
    const last = parts.at(-1)!, isOver = !guest && last.times + 1 >= stays // someone else's round is theirs to change
    if (!isOver) { parts.push({ ...last, times: guest ? 0 : last.times + 1 }); continue }
    const round = (last.round + 1) % S.track.length, key = JSON.stringify(sceneOf(round)), its = ready.get(key)
    if (!its) break
    parts.push({ key, round, made: its, times: 0 })
    stays = config.music.times
  }
  return parts
}
const joined = (parts: Part[]) => parts.map((part, i) => i ? after(parts[i - 1]!.made.tails[0]!, part.made.loop) : part.made.loop).join('') + parts.at(-1)!.made.tails[0]!

/** How late a sound may start and still be said to be on time. */
const LATE = 50
/** When something else comes in, once that is set. Should that be just as a round ends, the round is not started again: the two would sound together for a moment, with a pop. */
let due: number | undefined
/** Plays the round as it is now: at once from silence, else from the next bar on, or the next beat. Another round always waits until this one has gone round. */
async function refresh($: EngineInterface, step = BAR, isAnew = false) {
  if (!isWanted) return
  due = undefined
  const mine = ++asked, scene = sceneOf(), key = JSON.stringify(scene), round = roundAt()
  if (!isAnew && live?.key === key && live.round === round) return // changed back before anything came of it
  await making
  if (mine !== asked) return
  const work = make($, scene), { rate } = await form($)
  making = work.catch(() => {})
  const its = await work
  if (mine !== asked || !isWanted) return
  const most = rate === 44_100 ? config.music.inOne : 1 // elsewhere than on a Mac one round is all that fits
  let parts = partsFrom({ key, round, made: its, times: isAnew && live ? live.times : 0 }, most)
  const whole = joined(parts)
  const now = await $.clock.now(), isNew = !!live && live.round !== round, each = isNew || isAnew ? LOOP : step
  const at = live ? live.began + Math.ceil((now + config.music.aheadMs - live.began) / each) * each : now + config.music.aheadMs
  const isAtEnd = !!live && Math.round(at - live.began) % LOOP === 0
  due = live ? at : undefined
  const beat = isNew ? 0 : live ? Math.round((at - live.began) / BEAT) % 16 : rest // another round begins with its first bar
  let clip = wav(whole.slice((beat * its.loop.length) / 16), rate)
  $.clock.after(Math.max(0, at - (await $.clock.now())), async () => {
    if (mine !== asked || !isWanted) return
    const late = (await $.clock.now()) - at
    if (mine !== asked || !isWanted) return
    if (live && !isAtEnd && late > LATE) return go($, step, isAnew) // the moment has passed: the next one, instead of running after it
    due = undefined
    const isCut = !!live, from = live && late <= LATE ? at : at + Math.max(0, late), me = live = { key, round, began: from - beat * BEAT, times: parts[0]!.times }
    const file = (when: number, began: number, isCut: boolean) => { sound($, clip, isCut); walk(began, 0) }
    let made: { parts: Part[]; key: string; clip: ReturnType<typeof wav> } | undefined
    const following = (last: Part) => {
      const [, ...rest] = partsFrom(last, most + 1), parts = rest.length ? rest : [{ ...last }], key = parts.map(part => `${part.round} ${part.key}`).join() // alone, the next one is still being made
      return made?.key === key ? { ...made, parts } : made = { parts, key, clip: wav(joined(parts), rate) }
    }
    /** Goes along with what is heard, one time round after another, from `start`. At the end of a file the next one starts. */
    const walk = (start: number, i: number) => {
      const end = start + LOOP, then = parts[i + 1]
      void $.clock.now().then(time => {
        // Somebody came to the desk, did something there or left it since the file was made: then what follows is another round than the one in it.
        $.clock.after(Math.max(0, end - SOON - time), () => {
          if (live !== me) return
          if (!then) return void following({ ...parts[i]!, times: me.times }) // made in good time: it is a lot of sound to put together
          if (roundAt() !== me.round || due !== undefined) return
          const isOver = !guest && me.times + 1 >= turns()
          if (isOver === (then.round !== me.round)) return
          if (isOver) moveOn()
          go($, BAR, !isOver)
        })
        const on = async () => {
          const over = (await $.clock.now()) - end
          if (live !== me) return
          const late = over > LATE && !then ? over : 0
          me.began += late // the computer was busy or asleep: the dancer goes by what is heard
          if (then) {
            const isNext = then.round !== me.round, isBack = isNext && !guest && roundAt() === me.round && me.times + 1 < turns()
            if (isNext && !isBack && roundAt() === me.round) moveOn()
            Object.assign(me, { key: then.key, round: then.round, times: then.times })
            if (isBack) go($) // the DJ did something in the very last moment: back to their round, once this one has gone round
            walk(end, i + 1)
          } else {
            ;({ parts, clip } = following({ ...parts[i]!, times: me.times }))
            if (parts[0]!.round !== me.round && roundAt() === me.round) moveOn()
            Object.assign(me, { key: parts[0]!.key, round: parts[0]!.round, times: parts[0]!.times })
            file(end + late, end + late, false)
          }
          $.ui.invalidate('ui.render')
        }
        $.clock.after(Math.max(0, end - time), () => (due !== undefined && Math.abs(due - end) < BEAT / 2 ? $.clock.after(BEAT, () => { if (live === me) void on() }) : void on()))
      })
    }
    file(from, me.began, isCut)
    $.ui.invalidate('ui.render')
    void warmRounds($, me)
  })
}
const SOON = 1200
let making: Promise<unknown> = Promise.resolve()
function go($: EngineInterface, step?: number, isAnew?: boolean) { void refresh($, step, isAnew).catch(() => { isBroken = true; if (!live) stopMusic(); $.ui.invalidate('ui.render') }) }

/** The other rounds, the next one first, while this one plays, so that they are there when they are wanted. */
async function warmRounds($: EngineInterface, me: Live) {
  for (let i = 1; i < S.track.length; i++) if (await whenIdle(), live === me && !guest) await make($, sceneOf((me.round + i) % S.track.length)).catch(() => {})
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
/** After a change to the groove: plays it, from the next bar on or the next beat; another round when this one has gone round. */
export function changed($: EngineInterface, isQuick = false) {
  touch()
  if (isWanted) go($, isQuick ? BEAT : BAR)
}
/** What is to be heard has changed by someone else's hand: nothing of the player's own has. */
export function follow($: EngineInterface) { if (isWanted) go($) }
/** Another round was picked, so it starts from its first bar. */
export function rewind() { if (!live) rest = 0 }

/** As on the first day, for a player who is forgotten. */
export function forgetSound() { stopMusic(); isSoundOn = config.music.isOn; isRead = false; rest = 0; forgetGroove() }
