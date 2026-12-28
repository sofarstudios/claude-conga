// Listens for a name being typed. What it says is drawn beneath it by the panel, in the game's own lettering:
// the app's own field has a look, and a button, that cannot be changed.
import type { ClientModule } from 'claude-code'
const Field: ClientModule<{ fit: { widths: Record<string, number>; other: number; room: number } }, { text: string }> = ({ fit }, surface) => {
  const { Box, Text } = surface.elements
  if (surface.state === undefined) surface.setState({ text: '' })
  // One object throughout, so that two keys within a frame both count.
  const typed = surface.state ?? { text: '' }
  // Full when the drawn letters fill the field: the same sum as fitName in club.ts, which this cannot reach.
  const isFull = (text: string) => {
    const made = [...text.toUpperCase().normalize('NFC')].map(c => fit.widths[c] ?? fit.widths[c.normalize('NFD')[0]!])
    return (made.includes(undefined) ? made.length * fit.other : made.reduce<number>((sum, w) => sum + w!, 0)) > fit.room
  }
  surface.onPointer(e => { if (e.type === 'down') surface.post({ name: typed.text }) })
  surface.onKey(({ key, ctrl, meta }) => {
    if (key === 'return' || key === 'enter') return surface.post({ name: typed.text, isSent: true })
    const letter = key === 'space' ? ' ' : key, all = [...typed.text]
    if (key === 'backspace' || key === 'delete') typed.text = meta || ctrl ? '' : all.slice(0, -1).join('')
    else if ([...letter].length === 1 && !ctrl && !meta && !isFull(typed.text + letter)) typed.text += letter
    else return
    surface.post({ name: typed.text })
  })
  return <Box width="100%" height="100%"><Text> </Text></Box>
}
export default Field
