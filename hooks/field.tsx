// Listens for a name being typed. What it says is drawn beneath it by the panel, in the game's own lettering:
// the app's own field has a look, and a button, that cannot be changed.
import type { ClientModule } from 'claude-code'
const Field: ClientModule<{ dealt: { name: string; count: number }; fit: { widths: Record<string, number>; other: number; room: number } }, { text: string; count: number; isFresh: boolean; isPicked: boolean }> = ({ dealt, fit }, surface) => {
  const { Box, Text } = surface.elements
  if (surface.state === undefined) surface.setState({ text: dealt.name, count: dealt.count, isFresh: !!dealt.name, isPicked: false })
  // One object throughout, so that two keys within a frame both count.
  const typed = surface.state ?? { text: dealt.name, count: dealt.count, isFresh: !!dealt.name, isPicked: false }
  // The panel deals the names; a new one takes the place of whatever is here.
  if (typed.count !== dealt.count) Object.assign(typed, { text: dealt.name, count: dealt.count, isFresh: !!dealt.name, isPicked: false })
  // Full when the drawn letters fill the field: the same sum as fitName in club.ts, which this cannot reach.
  const isFull = (text: string) => {
    const made = [...text.normalize('NFC')].map(c => fit.widths[c] ?? fit.widths[c.normalize('NFD')[0]!])
    return (made.includes(undefined) ? made.length * fit.other : made.reduce<number>((sum, w) => sum + w!, 0)) > fit.room
  }
  surface.onPointer(e => {
    if (e.type !== 'down') return
    // A click picks a dealt name whole; another puts the I-beam at its end.
    if (typed.isPicked) typed.isFresh = false
    typed.isPicked = typed.isFresh
    surface.post({ name: typed.text, isPicked: typed.isPicked })
  })
  surface.onKey(({ key, ctrl, meta }) => {
    if (key === 'return' || key === 'enter') return surface.post({ name: typed.text, isSent: true })
    const letter = key === 'space' ? ' ' : key, all = [...typed.text]
    const isLetter = [...letter].length === 1 && !ctrl && !meta && /[\p{Script=Latin}0-9 ]/u.test(letter)
    if (key === 'backspace' || key === 'delete') typed.text = meta || ctrl || typed.isFresh ? '' : all.slice(0, -1).join('') // a dealt name goes all at once
    else if (isLetter && typed.isFresh) typed.text = letter
    else if (isLetter && !isFull(typed.text + letter)) typed.text += letter
    else return
    typed.isFresh = typed.isPicked = false
    surface.post({ name: typed.text })
  })
  return <Box width="100%" height="100%"><Text> </Text></Box>
}
export default Field
