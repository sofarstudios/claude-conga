// The music, as notes and patterns, and all that a player can change in it. Six rounds that build and come back down, in C minor. No sound is made here: see picture/sound.html and hooks/player.ts.
// Drums: 16 characters a bar, 1-9 = how hard. Bass: step:scale-degree:length, from each bar's root. Tune: step:midi:length, bars split by |.
import type { EngineInterface } from 'claude-code'
import { config } from '../config'

export type Note = number[]
/** One sound of a lane. `g` is its style, for the dice. */
export type Pattern = { n: string; g?: string; b?: Note[]; [voice: string]: unknown }
type Bank = { p: Pattern[][]; r: number[]; g: string }
/** The sound of each lane, 0 for silence, then whose tune it plays, then a bank of its own once the dice have rolled. */
type Round = [number, number, number, number, number, number, number, Bank?]

const notes = (text: string): Note[] => text.trim().split(/\s+/).filter(Boolean).map(x => x.split(':').map(Number))
const ROOT = [0, 0, -2, -1] // bars: Cm, Cm, Ab, Bb
const CHORD = [[51, 55, 58, 62], [51, 55, 58, 63], [51, 55, 58, 60], [50, 53, 56, 60]]

/** The tune of each round. 72 = C, 74 = D, 75 = E flat, 77 = F, 79 = G, 80 = A flat, 82 = B flat, 84 = high C. Numbers after the length add a chord: scale steps below the note, which follow it when it moves. */
const TUNES = [
  '0:72:3 6:79:3 |  | 32:72:3 38:79:3 | ',
  '0:72:3 6:79:3 12:75:2 | 16:72:3 22:67:4 28:70:2 | 32:72:3 38:79:3 44:79:2 | 48:77:3 54:74:4 60:70:2',
  '0:72:3 4:75:2 6:79:2 8:84:1 12:75:2 | 16:72:3 20:70:2 22:67:4 28:70:2 | 32:72:3 36:77:2 38:79:2 40:84:1 44:79:2 | 48:77:3 52:70:2 54:74:2 56:82:1 60:70:2',
  '0:72:3 4:75:2 6:79:2 8:84:1 10:77:2 12:75:2 14:74:2 | 16:72:3 20:70:2 22:67:4 28:70:2 30:74:2 | 32:72:3 36:77:2 38:79:2 40:84:1 42:80:2 44:79:2 46:75:2 | 48:77:3 52:70:2 54:74:2 56:82:1 60:70:2 62:77:2',
  '0:72:3 4:75:2 6:79:2 8:84:1 10:77:2 12:75:2 14:74:2 | 16:72:3 20:70:2 22:67:4 26:79:1 28:70:2 30:74:2 | 32:75:3 36:79:2 38:80:2 40:84:3 44:82:2 46:80:2 | 48:82:3 52:79:2 54:77:3 58:75:1 59:77:1 60:74:4',
  '0:72:3:-3:-5 4:75:2 6:79:2:-2:-4 8:84:1 9:82:1 10:77:2 12:75:2:-2:-5 14:74:2 | 16:72:3:-3:-5 20:70:2 22:67:2:-2:-4 24:70:2 26:79:1 27:77:1 28:70:2:-2:-4 30:74:2 | 32:72:3:-2:-5 36:77:2 38:79:2:-2:-4 40:84:1 41:82:1 42:80:2 44:79:2:-2:-4 46:75:2 | 48:77:3:-2:-4 52:70:2 54:74:2:-2:-5 56:82:1 57:80:1 58:77:1 59:74:1 60:70:2:-3:-5 62:77:2',
].map(tune => notes(tune.replaceAll('|', '')))
/** The sounds of each round: beats, hats, congas, bass, pads, lead. */
const ROUNDS = [[3, 1, 3, 1, 0, 1], [3, 1, 3, 2, 0, 1], [3, 1, 3, 2, 2, 1], [4, 3, 1, 2, 4, 1], [0, 2, 2, 1, 1, 1], [1, 1, 1, 1, 1, 1]]

/** `v` is how loud a lane is in the mix. */
export const LANES: { n: string; c: string; v: number; p: Pattern[] }[] = [
  { n: 'Beats', c: '#ff8a5c', v: 1.15, p: [
    { n: 'Heartbeat', k: '9...8...9...8...' },
    { n: 'Dembow', k: '9...7...9...7...', d: '...8..7....8..7.', t: '..........4....5' },
    { n: 'Four floor', k: '9...9...9...9...', c: '....8.......8...' },
    { n: 'Shuffle', k: '9...9...9..49...', c: '....8.......8..3', r: '..4....5..4....3' }] },
  { n: 'Hats', c: '#f2d45c', v: 1.7, p: [
    { n: 'Offbeat', o: '..7...7...7...7.' },
    { n: 'Shaker', s: '4.83428442834386' },
    { n: 'Sixteens', h: '6353635363536354', o: '..5...5...5...6.' },
    { n: 'Full ride', h: '5.4.5.4.5.4.5.44', o: '..7...7...7...7.', s: '3253325332533254' }] },
  { n: 'Congas', c: '#e9a0a8', v: 0.95, p: [
    { n: 'Tumbao', s: '....7.......7...', a: '......6.......67', l: '...5......5.....' },
    { n: 'Cross step', a: '...6..6..6..6...', l: '6.......5.....5.', s: '....4.......7..4' },
    { n: 'Rolling', a: '..5..5.6..5..546', l: '6..4....6...4...', s: '....7.......7...' },
    { n: 'Carnival', a: '5.65..5.6.55.656', l: '..5...6....5....', s: '....8..5....8...', w: '6..5..6...5.6...' }] },
  { n: 'Bass', c: '#8fd46a', v: 0.42, p: [
    { n: 'Sub', b: notes('0:0:7 10:0:5') },
    { n: 'Undertow', f: 0.9, b: notes('0:0:3 3:0:1 6:0:2 10:-3:2 12:-1:3') },
    { n: 'Gallop', f: 1.1, b: notes('0:0:2 2:0:1 3:0:1 4:0:2 6:0:1 7:0:1 8:0:2 10:7:1 11:4:1 12:0:2 14:-1:2') },
    { n: 'Squelch', q: 1, b: notes('0:0:1 2:7:1 3:0:1 5:0:1 6:6:1 8:0:1 10:4:1 11:7:1 13:2:1 14:0:1') }] },
  { n: 'Pads', c: '#7fd0e8', v: 0.48, p: [
    { n: 'Warm pad', t: 'pad', x: '7...............' },
    { n: 'Choir', t: 'choir', x: '7...............' },
    { n: 'Tape', t: 'tape', x: '7.........5.....' },
    { n: 'Glow', t: 'glow', x: '7...............' }] },
  { n: 'Lead', c: '#c9b8ff', v: 0.46, p: [
    { n: 'Sweep', d: 0.25, tone: { sweep: 1 } }, { n: 'Flute', v: 'flute' }, { n: 'Piano', v: 'piano' },
    { n: 'Pluck', d: 0.25, tone: { v: 1.7, pluck: 0.34, wah: [9, 1.6, 0.09] } }] },
]
/** The last round's own first lead. q: filter, wah: where the filter opens from and to, and how fast. */
const WAH: Pattern = { n: 'Wah', d: 0.25, tone: { q: 7, wah: [1.4, 7, 0.1], glide: 0.04 } }

/** The last round has a bank of its own from the start, once thrown with the dice. */
const LAST: Bank = { r: [-4, -3, -2, -3], g: 'c-4,-3,-2,-3', p: [
  [{n: 'Skippy', g: '0Skippy', k: '9...9...9..59...', c: '....8.......8..3', r: '45.5....4544555.'}, {n: 'Four floor', g: '0Four floor', k: '9...9...9...9...', c: '....8.......8..3'}, {n: 'Tribal', g: '0Tribal', k: '9...9...9...9...', r: '..5.4.4..5.4.5.4'}, {n: 'Dembow', g: '0Dembow', k: '9...7...9...7...', d: '...8..7....8..7.', t: '..........4....5'}],
  [{n: 'Shaker', g: '1Shaker', s: '42834.8342834285'}, {n: 'Sixteens', g: '1Sixteens', h: '7463646364536354'}, {n: 'Offbeat', g: '1Offbeat', o: '..7...7...7...7.'}, {n: 'Open air', g: '1Open air', o: '..7....7.....7..', s: '.3.3.3.3.3.3.3.3'}],
  [{n: 'Answer', g: '2Answer', a: '.........6......', l: '......6.........', s: '....7...........'}, {n: 'Cascade', g: '2Cascade', a: '.4..4..6...4..6.', l: '...4....6.....6.', s: '....7.......7...', w: '.3..4..2..2..3..'}, {n: 'Cross step', g: '2Cross step', a: '...5..6..6..6..6', l: '5....4.....6....', s: '....4.......7...'}, {n: 'Tumbao', g: '2Tumbao', s: '....7.......7...', a: '......6.......67', l: '.....65.........'}],
  [{n: 'Offbeat', g: '3Offbeat', f: 1.3, b: [[2, 0, 2], [6, 0, 2], [10, 7, 2], [14, 7, 2]]}, {n: 'Bounce', g: '3Bounce', f: 1, b: [[0, 4, 2], [2, 7, 1], [3, 0, 2], [6, 7, 2], [10, 4, 1], [11, 7, 2], [14, 0, 2]]}, {n: 'Strut', g: '3Strut', f: 1.1, b: [[0, 0, 2], [2, 0, 2], [4, 6, 2], [6, 3, 2], [8, 3, 2], [10, -1, 2], [12, 2, 2], [14, 0, 2]]}, {n: 'Rubber', g: '3Rubber', f: 1.6, b: [[0, 0, 1], [2, 6, 1], [3, 4, 1], [6, 6, 1], [10, 7, 1], [11, 4, 1], [14, 4, 1]]}],
  [{n: 'Glow', g: '4Glow', t: 'glow', x: '7...............'}, {n: 'Choir', g: '4Choir', t: 'choir', x: '7...............'}, {n: 'Tape', g: '4Tape', t: 'tape', x: '7.........5.....'}, {n: 'Warm pad', g: '4Warm pad', t: 'pad', x: '7...............'}],
] }

// ---------- what the player has made of it
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x))
type State = { track: Round[]; round: number; mute: number[]; nope: Record<string, number> }
const fresh = (): State => ({ track: ROUNDS.map((lanes, i) => [...lanes, i, ...(i === 5 ? [copy(LAST)] : [])] as unknown as Round), round: 0, mute: LANES.map(() => 0), nope: {} })
export let S = fresh()
/** Alone, a lane beats every mute. It is not kept. */
export let solo = LANES.map(() => 0)
/** What the line's DJ plays, while that is someone else: it is heard and shown in place of the player's own, which stays as it is. */
type Guest = { at: number; round: Round; heard: number[] }
export let guest: Guest | undefined
export function setGuest(to: Guest | undefined) { guest = to }
export const roundAt = () => guest?.at ?? S.round
export const roundOf = (r = roundAt()) => (guest?.at === r ? guest.round : S.track[r]!)
export const isHeard = (lane: number) => guest ? !!guest.heard[lane] : solo.some(Boolean) ? !!solo[lane] : !S.mute[lane]
export const bankOf = (round: Round, lane: number) => (lane < 5 && round[7]?.p[lane]) || (lane === 5 && round[6] === 5 ? [WAH, ...LANES[5]!.p.slice(1)] : LANES[lane]!.p)
const patternOf = (round: Round, lane: number) => round[lane] ? bankOf(round, lane)[(round[lane] as number) - 1] : undefined
export const tuneOf = (r = roundAt()) => TUNES[S.track[r]![6]]!

/** All that picture/sound.html needs to play a round. */
export function sceneOf(r = roundAt()) {
  const round = roundOf(r), own = round[7], lead = patternOf(round, 5)
  return {
    lanes: LANES.map((_, i) => patternOf(round, i) ?? null), levels: LANES.map((lane, i) => isHeard(i) ? lane.v : 0),
    roots: own?.r ?? ROOT, chords: own ? own.r.map(root => VOICE[root]!) : CHORD,
    notes: tuneOf(r), tone: lead?.tone ?? null,
  }
}
export type Scene = ReturnType<typeof sceneOf>

let isRead = false
export async function readGroove($: EngineInterface) {
  if (isRead) return
  isRead = true
  const kept = await $.store.get('groove').catch(() => undefined) as { rev?: number; state?: State } | undefined
  if (kept?.state && kept.rev !== config.music.rev) await $.store.set('groove-before', kept).catch(() => {}) // what they had made is not lost
  if (kept?.rev !== config.music.rev || !kept.state) return
  S = { ...fresh(), ...kept.state }
}
export function keepGroove($: EngineInterface) { void $.store.set('groove', { rev: config.music.rev, state: S }).catch(() => {}) }
export function forgetGroove() { S = fresh(); solo = LANES.map(() => 0); isRead = false }

export const pickRound = (r: number) => { S.round = r }
export const pickSound = (lane: number, sound: number) => { const round = S.track[S.round]!; round[lane] = round[lane] === sound ? 0 : sound }
/** Nobody is at the desk: on to the next round, and after the last the first again. */
export const nextRound = () => { S.round = (S.round + 1) % S.track.length }
export const pressMute = (lane: number) => { S.mute[lane] = S.mute[lane] ? 0 : 1 }
export const pressSolo = (lane: number) => { solo[lane] = solo[lane] ? 0 : 1 }

// ---------- the dice: a round gets a bank of its own. Every pattern has a style, and what was audible as they rolled is marked down, so later ones lean away from it.
const PROGS = [[0, 0, -2, -1], [0, -4, 0, -4], [-2, -1, 0, 0], [0, 2, -1, -4], [0, 0, 0, 0], [-4, -3, -2, -3], [0, -1, -2, -1], [0, -1, -2, -3]]
const VOICE: Record<string, number[]> = { 0: [51, 55, 58, 62], 2: [50, 53, 55, 58], '-1': [50, 53, 56, 60], '-2': [51, 55, 58, 60], '-3': [50, 53, 55, 58], '-4': [51, 55, 56, 60] }
const rnd = (n: number) => Math.floor(Math.random() * n), any = <T>(a: T[]) => a[rnd(a.length)]!, odds = (p: number) => Math.random() < p
const str = (f: (i: number) => number) => Array.from({ length: 16 }, (_, i) => { const v = f(i); return v ? Math.min(9, Math.round(v)) : '.' }).join('')
const euclid = (k: number, turn: number, v: number) => str(i => ((i + turn) * k) % 16 < k ? v - rnd(3) : 0)
const spice = (p: number, v: number) => str(() => odds(p) ? v - rnd(2) : 0)
const four = () => str(i => i % 4 ? 0 : 9), clap = () => str(i => i === 4 || i === 12 ? 8 : i === 15 && odds(0.4) ? 3 : i === 7 && odds(0.25) ? 3 : 0)
const line = (on: number[], pick: (i: number, s: number) => number, max: number) => on.map((s, i) => [s, pick(i, s), Math.min(max, (on[i + 1] ?? 16) - s)])
const RIFF = [[0, 3, 6, 8, 11, 14], [0, 2, 6, 8, 10, 14], [0, 3, 4, 7, 10, 12], [0, 6, 7, 10, 14], [0, 2, 3, 6, 10, 11, 14]]
const pad = (t: string, x = '7...............') => () => ({ t, x })
const STYLES: Record<string, () => Record<string, unknown>>[] = [
  { 'Four floor': () => ({ k: four(), c: clap() }),
    Skippy: () => ({ k: str(i => i % 4 === 0 ? 9 : i === 11 || odds(0.08) ? 5 : 0), c: clap(), r: spice(0.25, 5) }),
    Dembow: () => ({ k: '9...7...9...7...', d: any(['...8..7....8..7.', '...8..7....8..75']), t: any(['..........4....5', '.......4.......5', '.............45.']) }),
    'Half time': () => ({ k: any(['9.....6...7.....', '9..5......8.....']), c: '........8.......', r: spice(0.15, 4) }),
    Tribal: () => ({ k: four(), r: euclid(any([5, 7]), rnd(16), 6) }),
    Heartbeat: () => ({ k: any(['9...8...9...8...', '9..7....9..7....']) }) },
  { Offbeat: () => ({ o: '..7...7...7...7.', h: odds(0.5) ? spice(0.25, 4) : undefined }),
    Sixteens: () => ({ h: str(i => [6, 3, 5, 3][i % 4]! + rnd(2)), o: odds(0.5) ? '..5...5...5...6.' : undefined }),
    Shaker: () => ({ s: any(['4.83428442834386', '42834.8342834285', '4.8.428342854286']) }),
    Ticks: () => ({ h: euclid(any([5, 7, 9]), rnd(16), 7) }),
    'Open air': () => ({ o: euclid(any([3, 5]), rnd(16), 7), s: str(i => i % 2 ? 3 : 0) }) },
  { Tumbao: () => ({ s: '....7.......7...', a: '......6.......67', l: spice(0.2, 6) }),
    'Cross step': () => ({ a: str(i => i % 3 === 0 && i ? 5 + rnd(2) : 0), l: euclid(3, rnd(16), 6), s: '....4.......7...' }),
    Rolling: () => ({ a: euclid(any([5, 7]), rnd(16), 6), l: euclid(3, rnd(16), 7) }),
    Answer: () => ({ a: str(i => i > 8 && odds(0.6) ? 6 : 0), l: '......6.........', s: '....7...........' }),
    Cascade: () => ({ a: euclid(5, rnd(16), 6), l: euclid(3, rnd(16), 6), s: '....7.......7...', w: euclid(5, rnd(16), 4) }) },
  { Sub: () => ({ f: 0.8, b: line(any([[0], [0, 10], [0, 6], [0, 8, 14]]), i => i ? any([0, 0, 4, -3]) : 0, 8) }),
    Bounce: () => ({ f: 1, b: line(any(RIFF), i => i % 2 ? 7 : any([0, 0, 4]), 2) }),
    Strut: () => ({ f: 1.1, b: line([0, 2, 4, 6, 8, 10, 12, 14].filter(i => !i || odds(0.8)), i => i ? any([-1, 0, 2, 3, 4, 6]) : 0, 2) }),
    Undertow: () => ({ f: 0.9, b: [[0, 0, 3], [3, 0, 1], [6, any([0, 4]), 2], [10, -3, 2], [12, -1, any([2, 3])]] }),
    Gallop: () => ({ f: 1.1, b: [[0, 0, 2], [2, 0, 1], [3, 0, 1], [4, 0, 2], [6, 0, 1], [7, any([0, 4]), 1], [8, 0, 2], [10, 7, 1], [11, any([4, 7]), 1], [12, 0, 2], [14, any([-1, -3]), 2]] }), // DUM da-da DUM da-da, a leap, then a step down
    Squelch: () => ({ q: 1, b: line(any(RIFF), i => i ? any([0, 0, 7, 6, 4, 2]) : 0, 1) }),
    Offbeat: () => ({ f: 1.3, b: line([2, 6, 10, 14], () => any([0, 0, 0, 7]), 2) }),
    Rubber: () => ({ f: 1.6, b: line(any(RIFF), i => i ? any([0, 4, 7, 6]) : 0, 1) }) },
  { 'Warm pad': pad('pad'), Tape: pad('tape', '7.........5.....'), Choir: pad('choir'), Glow: pad('glow') },
]
const weight = (style: string) => (style === 'c0,-1,-2,-3' ? 3 : 1) / (1 + 1.5 * (S.nope[style] ?? 0))
/** Four different styles, those marked down less likely. */
function draw4(styles: string[]) {
  const left = [...styles], out: string[] = []
  while (out.length < 4) {
    let x = Math.random() * left.reduce((sum, style) => sum + weight(style), 0), i = 0
    while (i < left.length - 1 && (x -= weight(left[i]!)) > 0) i++
    out.push(...left.splice(i, 1))
  }
  return out
}
export function rollDice() {
  const old = S.track[S.round]!, dislike = (style?: string) => { if (style) S.nope[style] = (S.nope[style] ?? 0) + 1 }
  for (let i = 0; i < 5; i++) { const p = patternOf(old, i); if (p) dislike(p.g ?? i + p.n) }
  dislike(old[7]?.g)
  const p = STYLES.map((styles, i) => draw4(Object.keys(styles).map(n => i + n)).map(g => ({ n: g.slice(1), g, ...styles[g.slice(1)]!() })))
  const was = old[7]?.r.join(), g = draw4(PROGS.filter(q => q.join() !== was).map(q => 'c' + q))[0]!
  S.track[S.round] = [...[0, 1, 2, 3, 4].map(i => old[i] ? 1 : 0), old[5], old[6], { p, r: g.slice(1).split(',').map(Number), g }] as unknown as Round // the first is always the likeliest style
}

// ---------- to the others in the line and from them
/** What this player has on, for the server: the round, what is heard of it, and its bank if it has one of its own. */
export function playedNow() {
  const round = S.track[S.round]!, bank = round[7]
  return { at: S.round, lanes: round.slice(0, 6), heard: LANES.map((_, i) => (isHeard(i) ? 1 : 0)), ...(bank && { bank: { r: bank.r, p: bank.p.map(lane => lane.map(({ g, ...sound }) => sound)) } }) }
}
const isWhole = (x: unknown, low: number, high: number): x is number => Number.isInteger(x) && (x as number) >= low && (x as number) <= high
/** The voices each lane has. A voice is sixteen steps, each a dot or how hard. */
const STEPS = ['krcdt', 'hos', 'alsw', '', 'x'], PADS = ['pad', 'choir', 'tape', 'glow']
function soundFrom(x: any, lane: number): Pattern | undefined {
  if (typeof x !== 'object' || !x || typeof x.n !== 'string' || !Object.hasOwn(STYLES[lane]!, x.n)) return
  const made: Pattern = { n: x.n }
  for (const voice of STEPS[lane]!) {
    if (x[voice] === undefined) continue
    if (typeof x[voice] !== 'string' || !/^[0-9.]{16}$/.test(x[voice])) return
    made[voice] = x[voice]
  }
  if (lane === 0 && !made.k || lane === 4 && !made.x) return
  if (lane === 4) { if (!PADS.includes(x.t)) return; made.t = x.t }
  if (lane === 3) {
    if (!Array.isArray(x.b) || !x.b.length || x.b.length > 16 || !x.b.every((one: any) => Array.isArray(one) && one.length === 3 && isWhole(one[0], 0, 15) && isWhole(one[1], -24, 24) && isWhole(one[2], 1, 16))) return
    made.b = x.b.map((one: number[]) => [...one])
    if (x.f !== undefined) { if (typeof x.f !== 'number' || !(x.f >= 0.2 && x.f <= 4)) return; made.f = x.f }
    if (x.q !== undefined) { if (x.q !== 0 && x.q !== 1) return; made.q = x.q }
  }
  return made
}
/** What came from the server, made on someone else's computer: only what this game could have made itself, or nothing. */
export function guestFrom(x: any): Guest | undefined {
  try {
    if (!isWhole(x.at, 0, ROUNDS.length - 1) || !Array.isArray(x.lanes) || x.lanes.length !== 6 || !x.lanes.every((one: unknown) => isWhole(one, 0, 4))) return
    if (!Array.isArray(x.heard) || x.heard.length !== 6 || !x.heard.every((one: unknown) => isWhole(one, 0, 1))) return
    let bank: Bank | undefined
    if (x.bank !== undefined) {
      const { r, p } = x.bank
      if (!Array.isArray(r) || r.length !== 4 || !r.every((one: unknown) => Number.isInteger(one) && Object.hasOwn(VOICE, String(one)))) return
      if (!Array.isArray(p) || p.length !== 5 || !p.every((lane: unknown) => Array.isArray(lane) && lane.length === 4)) return
      const sounds = p.map((lane: unknown[], i: number) => lane.map(one => soundFrom(one, i)))
      if (sounds.some(lane => lane.includes(undefined))) return
      bank = { r: [...r], p: sounds as Pattern[][], g: '' }
    }
    return { at: x.at, round: [...x.lanes, x.at, ...(bank ? [bank] : [])] as unknown as Round, heard: [...x.heard] }
  } catch { return }
}
