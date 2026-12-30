// Lies over a button the game draws itself and says when it is pressed: round a Button of its own the app would show a see-through box under the pointer.
import type { ClientModule } from 'claude-code'
const Press: ClientModule<{ columns: number; rows: number; label: string }, boolean> = ({ columns, rows }, surface) => {
  const { Box, Text } = surface.elements
  surface.onPointer(e => {
    if (e.button && e.button !== 'left') return
    const x = e.fine?.x ?? e.x + 0.5, y = e.fine?.y ?? e.y + 0.5, isOn = x >= 0 && y >= 0 && x <= columns && y <= rows
    if (e.type === 'down') surface.setState(isOn)
    else if (e.type === 'up') {
      if (surface.state && isOn) surface.post({ isPressed: true })
      surface.setState(false)
    }
  })
  surface.onKey(({ key }) => { if (key === 'return' || key === 'enter' || key === 'space') surface.post({ isPressed: true }) })
  return <Box width="100%" height="100%"><Text> </Text></Box>
}
export default Press
