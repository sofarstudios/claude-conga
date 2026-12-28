// Pushes what is drawn under it down the panel by growing taller, from the height it had, fast and then gently, after waiting `waitMs`, and says when it is there. See the end of a turn in register.tsx.
import type { ClientModule } from 'claude-code'
const STEP = 16
const Slide: ClientModule = (props, surface) => {
  const { Box } = surface.elements, { from, rows, ms, waitMs } = props as { from: number; rows: number; ms: number; waitMs: number }
  const gone = (surface.state as number | undefined) ?? 0, part = surface.isMotionReduced ? 1 : Math.min(1, Math.max(0, gone - waitMs) / ms)
  if (surface.state === undefined) {
    let at = 0
    surface.setState(0)
    const stop = surface.every(STEP, () => {
      at += STEP
      surface.setState(at)
      if (at < waitMs + ms && !surface.isMotionReduced) return
      stop()
      surface.post({ isThere: true })
    })
  }
  return <Box width={1} height={Math.round((from + (rows - from) * (1 - (1 - part) ** 3)) * 100) / 100} />
}
export default Slide
