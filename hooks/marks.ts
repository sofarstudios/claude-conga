// What a player drew on the page with the marker: strokes, each x and y by turns in the canvas's own measure. See marker.tsx.
export type Marks = number[][]
const ROUND = 12

/** Only whole numbers on the canvas, and not too many. */
export function isStroke(points: unknown): points is number[] {
  return Array.isArray(points) && points.length >= 2 && points.length % 2 === 0 && points.length <= 2000 && points.every(n => Number.isInteger(n) && n >= 0 && n <= 1920)
}

/** The strokes as a marker leaves them: round ends, corners a little soft. */
export function marksPicture(marks: Marks, { width, height, thick, colour, opacity = 1 }: { width: number; height: number; thick: number; colour: string; opacity?: number }) {
  const path = (p: number[]) => {
    let d = `M${p[0]} ${p[1]}`
    if (p.length < 6) return d + `L${p.at(-2)! + (p.length === 2 ? 0.1 : 0)} ${p.at(-1)}`
    // Each corner is rounded a little and no more: a fast hand leaves few points, and its line must stay where it was drawn.
    const by = (i: number, j: number) => { const [x, y, dx, dy] = [p[i]!, p[i + 1]!, p[j]! - p[i]!, p[j + 1]! - p[i + 1]!], part = Math.min(0.5, ROUND / (Math.hypot(dx, dy) || 1)); return `${Math.round((x + dx * part) * 10) / 10} ${Math.round((y + dy * part) * 10) / 10}` }
    for (let i = 2; i < p.length - 2; i += 2) d += `L${by(i, i - 2)}Q${p[i]} ${p[i + 1]} ${by(i, i + 2)}`
    return d + `L${p.at(-2)} ${p.at(-1)}`
  }
  // A picture may have 131,072 characters. Someone who draws a great deal gets the same lines with fewer points.
  const all = marks.map(p => `<path d="${path(p)}"/>`).join(''), each = Math.ceil(all.length / 100_000)
  const body = each < 2 ? all : marks.map(p => `<path d="${path(p.filter((_, i) => (i >> 1) % each === 0 || i >= p.length - 2))}"/>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 1920 1080"><g fill="none" stroke="${colour}" stroke-width="${thick}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}">${body}</g></svg>`
}

/** Fewer points, the same shape: none that is left out lies further than `off` from the line between its neighbours. */
function thinned(points: number[], off: number): [number, number][] {
  const all = Array.from({ length: points.length / 2 }, (_, i) => [points[i * 2]!, points[i * 2 + 1]!] as [number, number]), keep = new Set([0, all.length - 1]), todo: [number, number][] = [[0, all.length - 1]]
  while (todo.length) {
    const [a, b] = todo.pop()!, [ax, ay] = all[a]!, [bx, by] = all[b]!, long = Math.hypot(bx - ax, by - ay)
    let most = off, at = -1
    for (let i = a + 1; i < b; i++) {
      const [x, y] = all[i]!, far = long < 1 ? Math.hypot(x - ax, y - ay) : Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / long
      if (far > most) { most = far; at = i }
    }
    if (at > 0) { keep.add(at); todo.push([a, at], [at, b]) }
  }
  return [...keep].sort((a, b) => a - b).map(i => all[i]!)
}
/** The strokes in words, for Claude: the picture is not needed. */
export const inPoints = (marks: Marks) => marks.map((p, i) => `${i + 1}. ${thinned(p, 6).map(q => q.join(',')).join(' ')}`).join('\n')
