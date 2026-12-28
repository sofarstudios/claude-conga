// Listens for a name being typed. What it says is drawn beneath it by the panel, in the game's own lettering:
// the app's own field has a look, and a button, that cannot be changed.
import type { ClientModule } from 'claude-code'
const Field: ClientModule<{ letters: number }, { text: string }> = ({ letters }, surface) => {
  const { Box, Text } = surface.elements
  if (surface.state === undefined) surface.setState({ text: '' })
  // One object throughout, so that two keys within a frame both count.
  const typed = surface.state ?? { text: '' }
  surface.onPointer(e => { if (e.type === 'down') surface.post({ name: typed.text }) })
  surface.onKey(({ key, ctrl, meta }) => {
    if (key === 'return' || key === 'enter') return surface.post({ name: typed.text, isSent: true })
    const letter = key === 'space' ? ' ' : key, all = [...typed.text]
    if (key === 'backspace' || key === 'delete') typed.text = meta || ctrl ? '' : all.slice(0, -1).join('')
    else if ([...letter].length === 1 && !ctrl && !meta && all.length < letters) typed.text += letter
    else return
    surface.post({ name: typed.text })
  })
  return <Box width="100%" height="100%"><Text> </Text></Box>
}
export default Field
