// The game bar's words. The clock has a slot of fixed width, as its digits differ in width;
// clock and state are drawn alike, side by side, so they stay level. Both are grey,
// and orange when time is nearly up.
import type { ClientModule } from 'claude-code'
const Bar: ClientModule<{ endsAt: number | null; pausedMs: number | null; lastCallMs: number; label: string; isDrawing: boolean }, number> = ({ endsAt, pausedMs, lastCallMs, label, isDrawing }, surface) => {
  const { Box, Text } = surface.elements
  if (surface.state === undefined) {
    surface.setState(Date.now())
    surface.every(400, () => surface.setState(Date.now()))
  }
  // No dots, then one, two, three, over and over: the only sign of progress there is.
  const dots = isDrawing ? ' ' + '.'.repeat(Math.floor(Date.now() / 400) % 4) : ''
  // Between turns there is nothing to count.
  if (endsAt === null) return <Box height={1}><Text bold color="inactive" wrap="truncate">{label + dots}</Text></Box>
  const left = Math.max(0, Math.ceil((pausedMs ?? endsAt - Date.now()) / 1000))
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
  const color = pausedMs === null && left <= lastCallMs / 1000 ? 'claude' : 'inactive'
  return (
    <Box flexDirection="row" height={1}>
      <Box width={5} height={1} flexShrink={0}><Text bold color={color}>{clock}</Text></Box>
      <Box height={1}><Text bold color={color} wrap="truncate">{label + dots}</Text></Box>
    </Box>
  )
}
export default Bar
