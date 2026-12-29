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
const ROUNDS = [[3, 1, 3, 1, 0, 1], [3, 1, 3, 2, 0, 1], [3, 1, 3, 2, 2, 1], [4, 3, 1, 2, 4, 1], [0, 2, 2, 1, 1, 1], [3, 3, 3, 4, 4, 1]]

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
    { n: 'Pulse', d: 0.25 }, { n: 'Flute', v: 'flute' }, { n: 'Piano', v: 'piano' },
    { n: 'Pluck', d: 0.25, tone: { v: 1.7, pluck: 0.34, wah: [9, 1.6, 0.09] } }] },
]
/** Takes on the Pulse lead; none picked means the plain one. d: how wide the pulse is, d2: that of the octave below, det: stacked copies in cents, cut/q: filter, a/r: attack and release, v: level, so that all are as loud. */
export const TONES: { n: string; [knob: string]: unknown }[] = [
  { n: 'Thin', v: 1.7, d: 0.1, d2: 0.125, cut: 6500 },
  { n: 'Hollow', v: 0.92, d: 0.5, d2: 0.5, cut: 2300 },
  { n: 'Fat', v: 0.8, det: [-13, 0, 13] },
  { n: 'Sweep', sweep: 1 },
  { n: 'Soft', v: 1.1, a: 0.035, r: 0.11, cut: 1500 },
  { n: 'Octave', up: 0.5 },
  { n: 'Flip', flip: 1, d: 0.25 },
  { n: 'Wah', q: 7, wah: [1.4, 7, 0.1], glide: 0.04 },
]

/** The last round has a bank of its own from the start, once thrown with the dice. */
const LAST: Bank = { r: [0, -1, -2, -3], g: 'c0,-1,-2,-3', p: [
  [{ n: 'Dembow', g: '0Dembow', k: '9...7...9...7...', d: '...8..7....8..7.', t: '..........4....5' }, { n: 'Tribal', g: '0Tribal', k: '9...9...9...9...', r: '5..6..5..6..5.6.' }, { n: 'Half time', g: '0Half time', k: '9.....6...7.....', c: '........8.......', r: '...4.........3..' }, { n: 'Heartbeat', g: '0Heartbeat', k: '9..7....9..7....' }],
  [{ n: 'Sixteens', g: '1Sixteens', h: '6353635363536354', o: '..5...5...5...6.' }, { n: 'Ticks', g: '1Ticks', h: '7..6.7..6.7..6.5' }, { n: 'Shaker', g: '1Shaker', s: '4.83428442834386' }, { n: 'Open air', g: '1Open air', o: '..7..6....7..6..', s: '.3.3.3.3.3.3.3.3' }],
  [{ n: 'Cascade', g: '2Cascade', a: '6..5..6..5..6...', l: '..6....5....6...', s: '....7.......7...', w: '.4..3..4...3..4.' }, { n: 'Rolling', g: '2Rolling', a: '..5..5.6..5..5.6', l: '6..4....6...4...' }, { n: 'Cross step', g: '2Cross step', a: '...6..5..6..5..6', l: '6....5....6.....', s: '....4.......7...' }, { n: 'Answer', g: '2Answer', a: '.........6.66.6.', l: '......6.........', s: '....7...........' }],
  [{ n: 'Strut', g: '3Strut', f: 1.1, b: notes('0:0:2 2:2:2 4:4:2 6:3:2 8:0:2 10:6:2 12:4:2 14:-1:2') }, { n: 'Bounce', g: '3Bounce', f: 1, b: notes('0:0:2 3:7:2 6:0:2 8:7:2 11:4:2 14:7:2') }, { n: 'Rubber', g: '3Rubber', f: 1.6, b: notes('0:0:1 2:7:1 6:4:1 8:0:1 10:6:1 14:7:1') }, { n: 'Gallop', g: '3Gallop', f: 1.1, b: notes('0:0:2 2:0:1 3:0:1 4:0:2 6:0:1 7:4:1 8:0:2 10:7:1 11:4:1 12:0:2 14:-1:2') }],
  [{ n: 'Tape', g: '4Tape', t: 'tape', x: '7.........5.....' }, { n: 'Warm pad', g: '4Warm pad', t: 'pad', x: '7...............' }, { n: 'Choir', g: '4Choir', t: 'choir', x: '7...............' }, { n: 'Glow', g: '4Glow', t: 'glow', x: '7...............' }],
] }

// ---------- what the player has made of it
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x))
type State = { track: Round[]; round: number; mute: number[]; nope: Record<string, number>; tune: Record<number, Note[]>; tone: number }
const fresh = (): State => ({ track: ROUNDS.map((lanes, i) => [...lanes, i, ...(i === 5 ? [copy(LAST)] : [])] as unknown as Round), round: 0, mute: LANES.map(() => 0), nope: {}, tune: {}, tone: 1 + TONES.findIndex(tone => tone.n === 'Wah') })
export let S = fresh()
/** Alone, a lane beats every mute. It is not kept. */
export let solo = LANES.map(() => 0)
export const isHeard = (lane: number) => solo.some(Boolean) ? !!solo[lane] : !S.mute[lane]
export const bankOf = (round: Round, lane: number) => (lane < 5 && round[7]?.p[lane]) || LANES[lane]!.p
const patternOf = (round: Round, lane: number) => round[lane] ? bankOf(round, lane)[(round[lane] as number) - 1] : undefined
export const tuneOf = (r = S.round) => S.tune[S.track[r]![6]] ?? TUNES[S.track[r]![6]]!

/** All that picture/sound.html needs to play a round. */
export function sceneOf(r = S.round) {
  const round = S.track[r]!, own = round[7], lead = patternOf(round, 5)
  return {
    lanes: LANES.map((_, i) => patternOf(round, i) ?? null), levels: LANES.map((lane, i) => isHeard(i) ? lane.v : 0),
    roots: own?.r ?? ROOT, chords: own ? own.r.map(root => VOICE[root]!) : CHORD,
    notes: tuneOf(r), tone: lead?.tone ?? (round[5] === 1 ? TONES[S.tone - 1] : undefined) ?? null,
  }
}
export type Scene = ReturnType<typeof sceneOf>

let past: string[] = []
let isRead = false
export async function readGroove($: EngineInterface) {
  if (isRead) return
  isRead = true
  const kept = await $.store.get('groove').catch(() => undefined) as { rev?: number; state?: State; past?: string[] } | undefined
  if (kept?.state && kept.rev !== config.music.rev) await $.store.set('groove-before', kept).catch(() => {}) // what they had made is not lost
  if (kept?.rev !== config.music.rev || !kept.state) return
  S = { ...fresh(), ...kept.state }
  past = kept.past ?? []
}
export function keepGroove($: EngineInterface) { void $.store.set('groove', { rev: config.music.rev, state: S, past: past.slice(-10) }).catch(() => {}) }
export function forgetGroove() { S = fresh(); solo = LANES.map(() => 0); past = []; isRead = false }

/** Does something that can be undone. */
function edit(change: () => void) {
  past.push(JSON.stringify([S.track, S.nope, S.tune]))
  if (past.length > 60) past.shift()
  change()
}
export function undo() {
  const was = past.pop()
  if (was) [S.track, S.nope, S.tune] = JSON.parse(was)
  return !!was
}
export const pickRound = (r: number) => { S.round = r }
export const pickSound = (lane: number, sound: number) => edit(() => { const round = S.track[S.round]!; round[lane] = round[lane] === sound ? 0 : sound })
export function pickTone(tone: number) { // the lit one again for the plain Pulse
  const round = S.track[S.round]!, isOn = round[5] === 1
  S.tone = isOn && S.tone === tone ? 0 : tone
  if (!isOn) edit(() => { round[5] = 1 })
}
export const pressMute = (lane: number) => { S.mute[lane] = S.mute[lane] ? 0 : 1 }
export const pressSolo = (lane: number) => { solo[lane] = solo[lane] ? 0 : 1 }

// ---------- the tune, note by note
/** The pitches a note can have: all in the scale, so that no move sounds wrong. */
export const PITCHES = Array.from({ length: 26 }, (_, i) => 62 + i).filter(m => [0, 2, 3, 5, 7, 8, 10].includes(m % 12))
const change = (work: (tune: Note[]) => void) => edit(() => { const own = S.track[S.round]![6]; work(S.tune[own] = copy(tuneOf())) })
/** Moves a note. While it is dragged only the first move is one to undo. */
export function moveNote(i: number, pitch: number, isDragged = false) {
  if (isDragged) S.tune[S.track[S.round]![6]]![i]![1] = pitch
  else change(tune => { tune[i]![1] = pitch })
}
/** Makes a note longer or shorter by a step, as far as the next note or the end. Says whether it could. */
export function stretchNote(i: number, by: number) {
  const tune = tuneOf(), [at, , long] = tune[i]! as [number, number, number], to = long + by
  if (to < 1 || at + to > Math.min(64, ...tune.map(n => n[0]!).filter(x => x > at))) return false
  change(own => { own[i]![2] = to })
  return true
}
export const dropNote = (i: number) => change(tune => { tune.splice(i, 1) })
/** One note at a time: a note already on that step moves, a longer one before it is cut short. Says which it is now. */
export function addNote(at: number, pitch: number) {
  change(tune => {
    const same = tune.find(n => n[0] === at)
    if (same) { same[1] = pitch; return }
    for (const n of tune) if (n[0]! < at && n[0]! + n[2]! > at) n[2] = at - n[0]!
    tune.push([at, pitch, Math.min(2, Math.min(64, ...tune.map(n => n[0]!).filter(x => x > at)) - at)])
    tune.sort((a, b) => a[0]! - b[0]!)
  })
  return tuneOf().findIndex(n => n[0] === at)
}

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
  edit(() => {
    const old = S.track[S.round]!, dislike = (style?: string) => { if (style) S.nope[style] = (S.nope[style] ?? 0) + 1 }
    for (let i = 0; i < 5; i++) { const p = patternOf(old, i); if (p) dislike(p.g ?? i + p.n) }
    dislike(old[7]?.g)
    const p = STYLES.map((styles, i) => draw4(Object.keys(styles).map(n => i + n)).map(g => ({ n: g.slice(1), g, ...styles[g.slice(1)]!() })))
    const was = old[7]?.r.join(), g = draw4(PROGS.filter(q => q.join() !== was).map(q => 'c' + q))[0]!
    S.track[S.round] = [...[0, 1, 2, 3, 4].map(i => old[i] ? 1 : 0), old[5], old[6], { p, r: g.slice(1).split(',').map(Number), g }] as unknown as Round // the first is always the likeliest style
  })
}
