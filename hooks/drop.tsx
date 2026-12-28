// Moves what is drawn under it from one height to another by growing or shrinking, at once and coming to rest softly, and says when it is there. See hooks/night.ts.
import type { ClientModule } from 'claude-code'
const STEP = 16
const Drop: ClientModule = (props, surface) => {
  const { Box } = surface.elements, { from, to, ms } = props as { from: number; to: number; ms: number }
  const gone = (surface.state as number | undefined) ?? 0, part = surface.isMotionReduced ? 1 : Math.min(1, gone / ms)
  if (surface.state === undefined) {
    let at = 0
    surface.setState(0)
    const stop = surface.every(STEP, () => {
      at += STEP
      surface.setState(at)
      if (at < ms && !surface.isMotionReduced) return
      stop()
      surface.post({ isThere: true })
    })
  }
  return <Box width={1} flexShrink={0} height={Math.round((to + (from - to) * (1 - part) ** 3) * 100) / 100} />
}
export default Drop
