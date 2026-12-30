// The disco ball opens the sound tool. Under the pointer it glows a little, see register.tsx; as a Button the app would put a box round it.
import type { ClientModule } from 'claude-code'
/** How big the ball is, in cells. */
type Props = { columns: number; rows: number }
const Ball: ClientModule<Props> = ({ columns, rows }, surface) => {
  const { Text } = surface.elements
  surface.onPointer(e => {
    if (e.type !== 'up' || (e.button && e.button !== 'left')) return
    const x = (e.fine?.x ?? e.x + 0.5) / columns - 0.5, y = (e.fine?.y ?? e.y + 0.5) / rows - 0.5
    if (x * x + y * y <= 0.25) surface.post({ isPressed: true }) // it is round
  })
  return <Text> </Text>
}
export default Ball
