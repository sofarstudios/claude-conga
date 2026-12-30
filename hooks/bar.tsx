// The game bar's words: the ball, the clock, the state, always in that order. The dots and the clock have slots of fixed width, so that nothing moves as they change.
// All are drawn alike, side by side, so they stay level: grey, then orange, red and at last bold as time runs out.
import type { ClientModule } from 'claude-code'
type Call = { orangeMs: number; redMs: number; alertMs: number; words: string; alert: string }
type Props = { ball: string; endsAt: number | null; pausedMs: number | null; call: Call; label: string; isDrawing: boolean; isAsking?: boolean }
const Bar: ClientModule<Props, number> = ({ ball, endsAt, pausedMs, call, label, isDrawing, isAsking }, surface) => {
  const { Box, Text } = surface.elements
  if (surface.state === undefined) {
    surface.setState(Date.now())
    surface.every(400, () => surface.setState(Date.now()))
    // The session is on screen as long as this says so, whether the panel is open or not.
    const say = () => surface.post({ isSeen: true })
    surface.every(3000, say)
    say()
  }
  // No dots, then one, two, three, over and over: the only sign of progress there is.
  const dots = isDrawing ? '.'.repeat(Math.floor(Date.now() / 400) % 4) : ''
  // Between turns there is nothing to count.
  if (endsAt === null) return <Box height={1}><Text bold color="inactive" wrap="truncate">{`${ball} ${label}${dots}`}</Text></Box>
  const left = Math.max(0, Math.ceil((pausedMs ?? endsAt - Date.now()) / 1000))
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
  const isWithin = (ms: number) => pausedMs === null && left <= ms / 1000
  const isRed = isWithin(call.redMs), isLast = isWithin(call.alertMs), color = isRed ? '#e5383b' : isWithin(call.orangeMs) ? 'claude' : 'inactive'
  // At nought Claude may still be drawing: there is nothing left to hurry, so it says that again. A question is never talked over.
  const isHurry = isRed && left > 0 && !isAsking && !!call.words, words = (isLast && call.alert ? call.alert + ' ' : '') + (isHurry ? call.words : label)
  return (
    <Box flexDirection="row" height={1}>
      <Box height={1} flexShrink={0}><Text bold={isLast} color={color}>{`${ball} `}</Text></Box>
      <Box width={4} height={1} flexShrink={0}><Text bold={isLast} color={color}>{clock}</Text></Box>
      <Box height={1}><Text bold={isLast} color={color} wrap="truncate">{words}</Text></Box>
      <Box width={isDrawing && !isHurry ? 3 : 1} height={1} flexShrink={0}><Text bold={isLast} color={color}>{isHurry ? '' : dots}</Text></Box>
    </Box>
  )
}
export default Bar
