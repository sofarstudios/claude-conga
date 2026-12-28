// Says twice a second that the panel is on screen: the app does not tell when a person hides it, but then this stops.
import type { ClientModule } from 'claude-code'
const Pulse: ClientModule = (_props, surface) => {
  const { Text } = surface.elements
  if (surface.state === undefined) {
    const say = () => surface.post({ isStill: surface.isMotionReduced })
    surface.setState(true)
    surface.every(500, say)
    say()
  }
  return <Text> </Text>
}
export default Pulse
