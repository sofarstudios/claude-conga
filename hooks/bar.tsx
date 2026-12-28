// The game bar's words. The clock has a slot of fixed width, as its digits differ in width;
// clock and state are drawn alike, side by side, so they stay level. Both are grey,
// then orange, red and at last bold as time runs out.
import type { ClientModule } from 'claude-code'
type Call = { orangeMs: number; redMs: number; alertMs: number; words: string; alert: string }
type Props = { endsAt: number | null; pausedMs: number | null; call: Call; label: string; isDrawing: boolean; isAsking?: boolean }
const Bar: ClientModule<Props, number> = ({ endsAt, pausedMs, call, label, isDrawing, isAsking }, surface) => {
  const { Box, Text } = surface.elements
  if (surface.state === undefined) {
    surface.setState(Date.now())
    surface.every(400, () => surface.setState(Date.now()))
  }
  // No dots, then one, two, three, over and over: the only sign of progress there is.
  const dots = isDrawing ? '.'.repeat(Math.floor(Date.now() / 400) % 4) : ''
  // Between turns there is nothing to count.
  if (endsAt === null) return <Box height={1}><Text bold color="inactive" wrap="truncate">{label + dots}</Text></Box>
  const left = Math.max(0, Math.ceil((pausedMs ?? endsAt - Date.now()) / 1000))
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
  const isWithin = (ms: number) => pausedMs === null && left <= ms / 1000
  const isRed = isWithin(call.redMs), isLast = isWithin(call.alertMs), color = isRed ? '#e5383b' : isWithin(call.orangeMs) ? 'claude' : 'inactive'
  // At nought Claude may still be drawing: there is nothing left to hurry, so it says that again. A question is never talked over.
  const words = (isLast && call.alert ? call.alert + ' ' : '') + (isRed && left > 0 && !isAsking && call.words ? call.words : label + dots)
  return (
    <Box flexDirection="row" height={1}>
      <Box width={5} height={1} flexShrink={0}><Text bold={isLast} color={color}>{clock}</Text></Box>
      <Box height={1}><Text bold={isLast} color={color} wrap="truncate">{words}</Text></Box>
    </Box>
  )
}
export default Bar
