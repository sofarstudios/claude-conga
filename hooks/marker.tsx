// A marker for the page of a turn, bare or with a drawing on it: rough shapes for Claude to draw to. A part like this one hears the pointer but cannot draw a picture, so the stroke in hand is laid down
// as small squares at once, and register.tsx draws it as a smooth line once it has it: `held` says how much of each stroke is drawn there, and the squares of that are gone in the same moment.
import type { ClientModule } from 'claude-code'
type Props = { columns: number; rows: number; /** Of the canvas: its size, how far the strip reaches into it, and how thick the marker is. */ width: number; height: number; strip: number; thick: number; colour: string; held: number[] }
/** `strokes` are those since this part was put there, x and y by turns, in the canvas's own measure; `base` were there before. */
type State = { base: number; strokes: number[][]; isDown: boolean }
const STEP = 6, MOST = 900, WAITING = 500
const Marker: ClientModule<Props, State> = ({ columns, rows, width, height, strip, thick, colour, held }, surface) => {
  const { Box, Text } = surface.elements, state = surface.state ?? { base: held.length, strokes: [], isDown: false }
  if (!surface.state) surface.setState(state)
  const say = () => surface.post({ n: state.base + state.strokes.length - 1, points: state.strokes.at(-1)! })
  surface.onPointer(e => {
    if (e.type === 'enter' || e.type === 'leave') return
    const x = Math.round(((e.fine?.x ?? e.x + 0.5) / columns) * width), y = Math.round(((e.fine?.y ?? e.y + 0.5) / rows) * height)
    const at = [Math.min(width, Math.max(0, x)), Math.min(height, Math.max(strip, y))]
    if (e.type === 'down') {
      if ((e.button && e.button !== 'left') || y < strip) return // the strip is not theirs to draw on
      state.strokes.push(at)
      state.isDown = true
    } else if (!state.isDown) return
    else {
      const now = state.strokes.at(-1)!
      if (e.type === 'up' || Math.hypot(at[0]! - now.at(-2)!, at[1]! - now.at(-1)!) >= STEP) now.push(...at)
      else return
      if (e.type === 'up') { state.isDown = false; say() }
      else if (now.length >= MOST) { say(); state.strokes.push(at) } // a very long one goes on as the next
      else if (now.length - (held[state.base + state.strokes.length - 1] ?? 0) > WAITING / 2 && now.length % 60 < 2) say()
    }
    surface.setState({ ...state })
  })
  // The squares of all that is not drawn yet, close enough together to look like a line.
  const squares: [number, number][] = [], wide = (thick * columns) / width, tall = (thick * rows) / height
  state.strokes.forEach((points, i) => {
    const from = held[state.base + i] ?? 0
    if (from >= points.length) return
    for (let k = Math.max(0, from - 2); k < points.length; k += 2) {
      const [ax, ay] = [points[Math.max(0, k - 2)]!, points[Math.max(1, k - 1)]!], [bx, by] = [points[k]!, points[k + 1]!], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (thick * 0.4)))
      for (let j = 1; j <= n && squares.length < 3000; j++) squares.push([ax + ((bx - ax) * j) / n, ay + ((by - ay) * j) / n])
    }
  })
  return (
    <Box width="100%" height="100%" overflow="hidden">
      <Text> </Text>
      {squares.map(([x, y], i) => <Box key={`${i}`} position="absolute" left={(x / width) * columns - wide / 2} top={(y / height) * rows - tall / 2} width={wide} height={tall} backgroundColor={colour} />)}
    </Box>
  )
}
export default Marker
