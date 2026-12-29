// Feels for the pointer over the sky of the sound tool, and for the keys once it was clicked. What it means is worked out in deck.tsx.
import type { ClientModule } from 'claude-code'
type Touch = { n: number; type: string; x: number; y: number }
const Sky: ClientModule<null, { count: number; last: Touch[]; isDown: boolean }> = (_props, surface) => {
  const { Box, Text } = surface.elements
  if (surface.state === undefined) surface.setState({ count: 0, last: [], isDown: false })
  const mine = surface.state ?? { count: 0, last: [], isDown: false }
  // Only the newest message of a frame arrives, so each brings the few before it along.
  const say = (type: string, x = 0, y = 0) => { mine.last = [...mine.last, { n: ++mine.count, type, x, y }].slice(-8); surface.post({ last: mine.last }) }
  surface.onPointer(e => {
    if (e.button && e.button !== 'left') return
    if (e.type === 'down') mine.isDown = true
    if (e.type === 'up') mine.isDown = false
    say(e.type === 'move' && mine.isDown ? 'drag' : e.type, e.fine?.x ?? e.x + 0.5, e.fine?.y ?? e.y + 0.5)
  })
  surface.onKey(({ key, ctrl, meta, shift }) => say(`key ${ctrl || meta ? 'cmd ' : ''}${shift && (key === 'left' || key === 'right') ? 'shift ' : ''}${key}`))
  return <Box width="100%" height="100%"><Text> </Text></Box>
}
export default Sky
