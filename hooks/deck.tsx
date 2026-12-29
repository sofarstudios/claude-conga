// The sound tool: it covers the disco room while it is open. Six rounds, six lanes of four sounds each, and a tune to draw in the sky. The music is in groove.ts, its sound in player.ts, its looks in stage.ts.
import type { EngineInterface } from 'claude-code'
import { addNote, bankOf, dropNote, isHeard, LANES, moveNote, pickRound, pickSound, pickTone, PITCHES, pressMute, pressSolo, rollDice, S, sceneOf, solo, stretchNote, TONES, tuneOf, undo } from './groove'
import { changed, hear, isPlayingMusic, playhead, pressSound, rewind, warmNotes } from './player'
import { backdrop, ball, closeKey, diceKey, dropKey, floorPicture, muteKey, noteAt, padKey, playKey, roundKey, soloKey, spotAt, toneKey, toolLayout, tunePicture, type ToolLayout } from './stage'

type Cell = { width: number; height: number }
let picked: number | undefined, ghost: number[] | undefined, rolls = 0
let drag: { y: number; from: number; hasMoved: boolean } | undefined, press: { x: number; y: number } | undefined
let place: ToolLayout | undefined, cell: Cell = { width: 8, height: 20 }, seen = 0

/** What moves, as last drawn: it is only made anew when what it shows has changed, or it would start again and flicker. */
const drawn = new Map<string, { key: string; source: string }>()
function once(name: string, key: string, make: () => string) {
  const was = drawn.get(name)
  if (was?.key === key) return was.source
  const source = make()
  drawn.set(name, { key, source })
  return source
}
/** The panel was away or shut, and what moved in it stopped: next time it is drawn from where the music is. */
export function freshDeck() { drawn.clear(); picked = ghost = drag = press = undefined; seen = 0 }

export async function deck($: EngineInterface, e: any, size: Cell, isStill: boolean, close: () => void) {
  const { Box, Svg, Button, Client } = $.ui.resolve(e), width = Math.round(e.props.bodyColumns * size.width), height = Math.round(Math.max(3, e.props.scroll.bodyRows) * size.height)
  cell = size
  const l = place = toolLayout(width, height), across = (px: number) => px / size.width, up = (px: number) => px / size.height, panel = `${width} ${height}`
  const isOn = isPlayingMusic(), head = playhead(await $.clock.now()), at = head.isMoving ? head.at : undefined, music = `${head.isMoving ? head.key : 'rest ' + head.at} ${isStill}`
  const round = S.track[S.round]!, tune = tuneOf(), isWaiting = isOn && (!head.isMoving || head.key !== JSON.stringify(sceneOf())), isTuneHeard = head.isMoving && head.round === S.round
  const redraw = () => $.ui.invalidate('ui.render')
  // Nothing here is waited for: the app puts a spinner of its own on a button until its press has ended.
  const act = (work: () => void, isQuick = false) => () => { work(); changed($, isQuick); redraw() }
  const begin = (work: () => void) => () => { work(); void pressSound($, true).then(redraw); changed($); redraw() } // a sound that is picked is also played
  const shown = (key: string, source: string, alt: string, box: { x: number; y: number; w: number; h: number }) =>
    <Box key={`${key}-box`} position="absolute" top={up(box.y)} left={across(box.x)}><Svg source={source} alt={alt} width={Math.round(box.w * 100) / 100} height={Math.round(box.h * 100) / 100} /></Box>
  const button = (key: string, label: string, box: { x: number; y: number; w: number; h: number }, source: string, onPress: () => void) => (
    <Box key={`${key}-box`} position="absolute" top={up(box.y)} left={across(box.x)}>
      <Button key={key} label={label} plain onPress={onPress}><Svg source={source} alt={label} width={Math.round(box.w * 100) / 100} height={Math.round(box.h * 100) / 100} /></Button>
    </Box>
  )
  const sky = { x: 0, y: 0, w: width, h: l.sky }, spin = once('ball', `${panel} ${head.isMoving && !isStill}`, () => ball(l, isStill ? undefined : at).source), mirror = ball0(l)
  return (
    <Box key="deck" position="absolute" top={0} left={0} width="100%" height="100%" overflow="hidden" backgroundColor="#130d29">
      {shown('deck-back', once('back', panel, () => backdrop(l)), 'Claude Conga', { x: 0, y: 0, w: width, h: height })}
      {shown('deck-ball', spin, ' ', { x: mirror.x, y: mirror.y, w: mirror.size, h: mirror.size })}
      {shown('deck-tune', once('tune', JSON.stringify([panel, tune, picked, ghost, !round[5] || !isHeard(5), isTuneHeard && head.key]), () => tunePicture(l, tune, { picked, ghost, isFaint: !round[5] || !isHeard(5), at: isTuneHeard ? at : undefined })), 'The tune', sky)}
      {shown('deck-floor', once('floor', `${panel} ${music}`, () => floorPicture(l, head.at, head.isMoving, isStill)), ' ', sky)}
      <Box key="sky-box" position="absolute" top={0} left={0} width="100%" height={up(l.sky)}><Client key="sky" module="./touch.tsx" width="100%" height="100%" props={null} /></Box>
      {button('deck-dice', 'Randomize this round', l.dice, diceKey(l, rolls), begin(() => { rollDice(); rolls++; picked = undefined }))}
      {button('deck-play', isOn ? 'Pause' : 'Play music', l.play, playKey(l, isOn), () => { void pressSound($, !isOn).then(redraw) })}
      {button('deck-close', 'Close', l.close, closeKey(l), close)}
      {picked !== undefined && button('deck-drop', 'Delete note', l.drop, dropKey(l), () => drop($))}
      {l.rounds.map((box, i) => button(`round-${i + 1}`, `Round ${i + 1}`, box, roundKey(l, i, S.round === i, S.round === i && isWaiting && head.round !== i), act(() => { pickRound(i); rewind(); picked = undefined })))}
      {LANES.map((lane, i) => [
        button(`mute-${i}`, `Mute ${lane.n}`, l.lanes[i]!.mute, muteKey(l, i, !!S.mute[i]), act(() => pressMute(i), true)),
        button(`solo-${i}`, `Solo ${lane.n}`, l.lanes[i]!.solo, soloKey(l, i, !!solo[i]), act(() => pressSolo(i), true)),
        ...bankOf(round, i).map((sound, j) => button(`pad-${i}-${j}`, sound.n, l.lanes[i]!.pads[j]!, padKey(l, i, j, sound.n, round[i] === j + 1, !isHeard(i), round[i] === j + 1 && isWaiting), begin(() => pickSound(i, j + 1)))),
      ])}
      {TONES.map((tone, i) => button(`tone-${i}`, tone.n, l.tones[i]!, toneKey(l, i, tone.n, round[5] === 1 && S.tone === i + 1, !isHeard(5)), begin(() => pickTone(i + 1))))}
    </Box>
  )
}
/** Where the ball hangs. */
function ball0(l: ToolLayout) { return once2(`${l.width} ${l.height}`, () => { const { size, x, y } = ball(l, undefined); return { size, x, y } }) }
let kept: { key: string; value: { size: number; x: number; y: number } } | undefined
const once2 = (key: string, make: () => { size: number; x: number; y: number }) => (kept?.key === key ? kept : (kept = { key, value: make() })).value

function drop($: EngineInterface) {
  if (picked === undefined) return
  dropNote(picked)
  picked = undefined
  changed($); $.ui.invalidate('ui.render')
}
function sing($: EngineInterface, pitch: number) { void hear($, pitch).catch(() => {}) }

/** What was done over the sky: a click on nothing puts a note there, a block is dragged up or down, or picked and then deleted. */
export function touched($: EngineInterface, data: unknown) {
  if (!place) return
  const l = place, before = JSON.stringify([picked, ghost])
  let isNew = false
  for (const { n, type, x: column, y: row } of (data as { last: { n: number; type: string; x: number; y: number }[] }).last) {
    if (n <= seen) continue
    seen = n
    const x = column * cell.width, y = row * cell.height, tune = tuneOf()
    if (type === 'enter') void warmNotes($).catch(() => {})
    else if (type === 'down') {
      const i = noteAt(l, tune, x, y)
      picked = i < 0 ? undefined : i; ghost = undefined
      if (i < 0) press = { x, y }
      else { drag = { y, from: PITCHES.indexOf(tune[i]![1]!), hasMoved: false }; sing($, tune[i]![1]!) }
    } else if (type === 'drag' && drag && picked !== undefined) {
      const to = PITCHES[Math.max(0, Math.min(PITCHES.length - 1, drag.from + Math.round((drag.y - y) / 9)))]!
      if (to === tune[picked]?.[1]) continue
      moveNote(picked, to, drag.hasMoved)
      drag.hasMoved = isNew = true
      sing($, to)
    } else if (type === 'move') ghost = noteAt(l, tune, x, y) >= 0 ? undefined : spotAt(l, x, y)
    else if (type === 'leave') ghost = undefined
    else if (type === 'up') {
      const spot = press && Math.hypot(x - press.x, y - press.y) <= 8 ? spotAt(l, x, y) : undefined
      if (spot) { picked = addNote(spot[0]!, spot[1]!); ghost = undefined; sing($, spot[1]!) }
      if (spot || drag?.hasMoved) changed($) // the round is made again once the note is where it stays
      isNew ||= !!spot; drag = press = undefined
    } else if (type.startsWith('key ')) { keyed($, type.slice(4)); isNew = true }
  }
  if (isNew || before !== JSON.stringify([picked, ghost])) $.ui.invalidate('ui.render')
}
function keyed($: EngineInterface, key: string) {
  const tune = tuneOf(), last = tune.length - 1, shift = (by: number) => {
    const to = picked === undefined ? undefined : PITCHES[PITCHES.indexOf(tune[picked]![1]!) + by]
    if (!to) return
    moveNote(picked!, to); sing($, to); changed($)
  }
  if (key === 'cmd z') { if (undo()) { picked = undefined; changed($) } }
  else if (picked !== undefined && (key === 'left' || key === 'right')) { if (stretchNote(picked, key === 'left' ? -1 : 1)) changed($) } // shorter or longer
  // With shift, or with none picked yet, they pick the note before or after.
  else if (key.endsWith('left')) picked = last < 0 ? undefined : picked === undefined ? last : Math.max(0, picked - 1)
  else if (key.endsWith('right')) picked = last < 0 ? undefined : picked === undefined ? 0 : Math.min(last, picked + 1)
  else if (key === 'up') shift(1)
  else if (key === 'down') shift(-1)
  else if (key === 'delete' || key === 'backspace') drop($)
  else if (key === 'return' || key === 'enter') { // one more after the picked one
    const now = picked === undefined ? undefined : tune[picked]!; let at = now ? now[0]! + now[2]! : 0
    while (at < 64 && tune.some(o => o[0]! <= at && o[0]! + o[2]! > at)) at++
    if (at < 64) { const pitch = now ? now[1]! : 72; picked = addNote(at, pitch); sing($, pitch); changed($) }
  } else if (key === 'space' || key === ' ') void pressSound($, !isPlayingMusic()).then(() => $.ui.invalidate('ui.render'))
  else if (key === 'r') { rollDice(); rolls++; picked = undefined; void pressSound($, true).then(() => $.ui.invalidate('ui.render')); changed($) }
}
