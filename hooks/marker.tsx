// A marker for the page of a turn, bare or with a drawing on it: rough shapes for Claude to draw to. A part like this one hears the pointer but cannot draw a picture, so the stroke in hand is laid down
// as small squares at once, and register.tsx draws it as a smooth line once it has it: `held` says how much of each stroke is drawn there, and the squares of that are gone in the same moment.
import type { ClientModule } from 'claude-code'
type Props = { columns: number; rows: number; /** Of the canvas: its size, how far the strip reaches into it, and how thick the marker is. */ width: number; height: number; strip: number; thick: number; colour: string; held: number[] }
/** `strokes` are those since this part was put there, x and y by turns, in the canvas's own measure; `base` were there before. */
type State = { base: number; strokes: number[][]; isDown: boolean; /** How much of the stroke in hand has been handed over. */ said: number }
const STEP = 6, MOST = 900
/** The app stops a part whose drawing is over 100,000 characters, and a square is up to 160 of them. So the line is handed over each time this much more of it is drawn, and what still waits is never more squares than this. */
const LENGTH = 1200, SQUARES = 400
const far = (p: number[], from: number) => { let sum = 0; for (let k = Math.max(2, from); k < p.length; k += 2) sum += Math.hypot(p[k]! - p[k - 2]!, p[k + 1]! - p[k - 1]!); return sum }
const short = (n: number) => Math.round(n * 100) / 100
const Marker: ClientModule<Props, State> = ({ columns, rows, width, height, strip, thick, colour, held }, surface) => {
  const { Box, Text } = surface.elements, state = surface.state ?? { base: held.length, strokes: [], isDown: false, said: 0 }
  if (!surface.state) surface.setState(state)
  const say = () => { state.said = state.strokes.at(-1)!.length; surface.post({ n: state.base + state.strokes.length - 1, points: state.strokes.at(-1)! }) }
  surface.onPointer(e => {
    if (e.type === 'enter' || e.type === 'leave') return
    const x = Math.round(((e.fine?.x ?? e.x + 0.5) / columns) * width), y = Math.round(((e.fine?.y ?? e.y + 0.5) / rows) * height)
    const at = [Math.min(width, Math.max(0, x)), Math.min(height, Math.max(strip, y))]
    if (e.type === 'down') {
      if ((e.button && e.button !== 'left') || y < strip) return // the strip is not theirs to draw on
      state.strokes = state.strokes.map((points, i) => ((held[state.base + i] ?? 0) >= points.length ? [] : points)) // those are drawn, so they need not be kept here
      state.strokes.push(at)
      state.said = 0
      state.isDown = true
    } else if (!state.isDown) return
    else {
      const now = state.strokes.at(-1)!
      if (e.type === 'up' || Math.hypot(at[0]! - now.at(-2)!, at[1]! - now.at(-1)!) >= STEP) now.push(...at)
      else return
      if (e.type === 'up') { state.isDown = false; say() }
      else if (now.length >= MOST) { say(); state.strokes.push(at); state.said = 0 } // a very long one goes on as the next
      else if (far(now, state.said) > LENGTH) say()
    }
    surface.setState({ ...state })
  })
  // The squares of all that is not drawn yet, close enough together to look like a line; further apart should there be too many.
  const squares: [number, number][] = [], wide = (thick * columns) / width, tall = (thick * rows) / height
  const waiting = state.strokes.map((points, i) => ({ points, from: held[state.base + i] ?? 0 })).filter(({ points, from }) => from < points.length)
  const apart = Math.max(thick * 0.4, waiting.reduce((sum, { points, from }) => sum + far(points, from), 0) / SQUARES)
  for (const { points, from } of waiting) {
    let left = 0 // from the last square to the point before
    if (!from) squares.push([points[0]!, points[1]!])
    for (let k = Math.max(2, from); k < points.length; k += 2) {
      const [ax, ay, bx, by] = points.slice(k - 2, k + 2) as [number, number, number, number], long = Math.hypot(bx - ax, by - ay)
      let at = apart - left
      for (; at <= long; at += apart) squares.push([ax + ((bx - ax) * at) / long, ay + ((by - ay) * at) / long])
      left = long - (at - apart)
    }
  }
  return (
    <Box width="100%" height="100%" overflow="hidden">
      <Text> </Text>
      {squares.slice(-SQUARES - 100).map(([x, y], i) => <Box key={`${i}`} position="absolute" left={short((x / width) * columns - wide / 2)} top={short((y / height) * rows - tall / 2)} width={short(wide)} height={short(tall)} backgroundColor={colour} />)}
    </Box>
  )
}
export default Marker
