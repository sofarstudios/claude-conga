// The sound tool: it covers the disco room while it is open. Six rounds, and six lanes of four sounds each. The music is in groove.ts, its sound in player.ts, its looks in stage.ts.
import type { EngineInterface } from 'claude-code'
import { dj, isOthers, mixed, othersWords } from './booth'
import { bankOf, guest, isHeard, LANES, pickRound, pickSound, pressMute, pressSolo, rollDice, roundAt, roundOf, S, sceneOf, solo, tuneOf } from './groove'
import { config } from '../config'
import { playerName } from './server'
import { isPlayingMusic, playhead, pressSound, rewind } from './player'
import { backdrop, ball, closeKey, diceKey, djName, floorPicture, muteKey, padKey, playKey, roundKey, soloKey, toolLayout, tunePicture, type ToolLayout } from './stage'

type Cell = { width: number; height: number }
let rolls = 0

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
export function freshDeck() { drawn.clear() }

export async function deck($: EngineInterface, e: any, size: Cell, isStill: boolean, close: () => void, tell: (words: string) => void) {
  const { Box, Svg, Button } = $.ui.resolve(e), width = Math.round(e.props.bodyColumns * size.width), height = Math.round(Math.max(3, e.props.scroll.bodyRows) * size.height)
  const l = toolLayout(width, height), across = (px: number) => px / size.width, up = (px: number) => px / size.height, panel = `${width} ${height}`
  const isOn = isPlayingMusic(), head = playhead(await $.clock.now()), at = head.isMoving ? head.at : undefined, music = `${head.isMoving ? `${head.key} ${head.beat}` : 'rest ' + head.at} ${isStill}`
  const round = roundOf(), chosen = roundAt(), tune = tuneOf(), isWaiting = isOn && (!head.isMoving || head.key !== JSON.stringify(sceneOf())), isTuneHeard = head.isMoving && head.round === chosen
  const redraw = () => $.ui.invalidate('ui.render')
  // Nothing here is waited for: the app puts a spinner of its own on a button until its press has ended.
  // While someone else is the DJ the desk shows what they play, and is not to be touched.
  const act = (work: () => void, isQuick = false) => () => { if (isOthers()) return tell(othersWords()); work(); mixed($, isQuick); redraw() }
  const begin = (work: () => void) => () => { if (isOthers()) return tell(othersWords()); work(); void pressSound($, true).then(redraw); mixed($); redraw() } // a sound that is picked is also played
  const shown = (key: string, source: string, alt: string, box: { x: number; y: number; w: number; h: number }) =>
    <Box key={`${key}-box`} position="absolute" top={up(box.y)} left={across(box.x)}><Svg source={source} alt={alt} width={Math.round(box.w * 100) / 100} height={Math.round(box.h * 100) / 100} /></Box>
  const button = (key: string, label: string, box: { x: number; y: number; w: number; h: number }, source: string, onPress: () => void) => (
    <Box key={`${key}-box`} position="absolute" top={up(box.y)} left={across(box.x)}>
      <Button key={key} label={label} plain onPress={onPress}><Svg source={source} alt={label} width={Math.round(box.w * 100) / 100} height={Math.round(box.h * 100) / 100} /></Button>
    </Box>
  )
  const sky = { x: 0, y: 0, w: width, h: l.sky }, spin = once('ball', `${panel} ${head.isMoving && !isStill} ${head.beat}`, () => ball(l, isStill ? undefined : at).source), mirror = ball0(l)
  return (
    <Box key="deck" position="absolute" top={0} left={0} width="100%" height="100%" overflow="hidden" backgroundColor="#130d29">
      {shown('deck-back', once('back', panel, () => backdrop(l)), config.name, { x: 0, y: 0, w: width, h: height })}
      {(dj ?? playerName) && (by => shown('deck-dj', by.source, by.words, by.box))(djName(l, config.dj.by.replace('{name}', (dj ?? playerName)!)))} {/* with nobody at it, whoever opens the desk is the DJ */}
      {shown('deck-ball', spin, ' ', { x: mirror.x, y: mirror.y, w: mirror.size, h: mirror.size })}
      {shown('deck-tune', once('tune', JSON.stringify([panel, tune, !round[5] || !isHeard(5), isTuneHeard && head.key, head.beat]), () => tunePicture(l, tune, { isFaint: !round[5] || !isHeard(5), at: isTuneHeard ? at : undefined })), 'The tune', sky)}
      {shown('deck-floor', once('floor', `${panel} ${music}`, () => floorPicture(l, head.at, head.isMoving, isStill)), ' ', sky)}
      {button('deck-dice', 'Randomize this round', l.dice, diceKey(l, rolls), begin(() => { rollDice(); rolls++ }))}
      {button('deck-play', isOn ? 'Pause' : 'Play music', l.play, playKey(l, isOn), () => { void pressSound($, !isOn).then(redraw) })}
      {button('deck-close', 'Close', l.close, closeKey(l), close)}
      {l.rounds.map((box, i) => button(`round-${i + 1}`, `Round ${i + 1}`, box, roundKey(l, i, chosen === i, chosen === i && isWaiting && head.round !== i), act(() => { pickRound(i); rewind() })))}
      {LANES.map((lane, i) => [
        button(`mute-${i}`, `Mute ${lane.n}`, l.lanes[i]!.mute, muteKey(l, i, guest ? !isHeard(i) : !!S.mute[i]), act(() => pressMute(i), true)),
        button(`solo-${i}`, `Solo ${lane.n}`, l.lanes[i]!.solo, soloKey(l, i, !guest && !!solo[i]), act(() => pressSolo(i), true)),
        ...bankOf(round, i).map((sound, j) => button(`pad-${i}-${j}`, sound.n, l.lanes[i]!.pads[j]!, padKey(l, i, j, sound.n, round[i] === j + 1, !isHeard(i), round[i] === j + 1 && isWaiting), begin(() => pickSound(i, j + 1)))),
      ])}
    </Box>
  )
}
/** Where the ball hangs. */
function ball0(l: ToolLayout) { return once2(`${l.width} ${l.height}`, () => { const { size, x, y } = ball(l, undefined); return { size, x, y } }) }
let kept: { key: string; value: { size: number; x: number; y: number } } | undefined
const once2 = (key: string, make: () => { size: number; x: number; y: number }) => (kept?.key === key ? kept : (kept = { key, value: make() })).value
