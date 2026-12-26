// Reports the cells left over beside something of known pixel size. See measure() in register.tsx.
import type { ClientModule } from 'claude-code'
const Ruler: ClientModule = (_props, surface) => {
  const { Text } = surface.elements
  if (surface.columns > 0 && surface.rows > 0) surface.post({ columns: surface.columns, rows: surface.rows })
  return <Text> </Text>
}
export default Ruler
