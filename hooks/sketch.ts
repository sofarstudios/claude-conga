// The shorthand Claude draws in: one thing to a line. Read by the panel, for the live sketch, and by the inking.
//   limb COLOUR WIDTH[>WIDTH] [TEXTURE] PATH     shape COLOUR [TEXTURE] PATH     line COLOUR WIDTH PATH
//   oval COLOUR X Y RX RY [TILT] [TEXTURE]       dots COLOUR RADIUS X Y X Y ...
// A drawing has two layers: the form, which is the thing asked for and all that is handed over, and its surroundings. A line with the word `around` in it is one of
// the surroundings: after the numbers of an oval or dots, before the PATH of the others, where a reader that does not know the word passes over it.
// Only known words, numbers and path letters get through, so nothing in a sketch can run.
export const palette: Record<string, string> = {
  yellow: '#e9b13a', orange: '#dd7a35', red: '#c8402f', pink: '#e4788a', purple: '#7d5a94', blue: '#3f6fa8', green: '#4c7a3c',
  brown: '#7a4a26', tan: '#cf8f55', cream: '#f6e3a4', white: '#fbf6ea', silver: '#a9b3b8', dark: '#23252e',
}
export const textures = ['lattice', 'stripes', 'spots', 'scales', 'fur']

const number = (word: string | undefined, low: number, high: number) => { const n = Number(word); return word !== undefined && word !== '' && Number.isFinite(n) ? Math.min(high, Math.max(low, n)) : undefined }

export type Item = { kind: string; colour: string; texture?: string; isAround?: true; [k: string]: any }

const AROUND = 'around'
/** Claude writes the word once, on a line of its own, and all that follows is around the thing. Here it goes into each of those lines, so that any of them can be read alone. */
export function marked(text: string) {
  let isAround = false
  return text.split('\n').flatMap(row => {
    if (row.trim().toLowerCase() === AROUND) { isAround = true; return [] }
    if (!isAround || !row.trim() || /^\s*#/.test(row) || row.split(/\s+/).includes(AROUND)) return [row]
    const at = /^\s*(shape|limb|line)\s/.test(row) ? row.search(/\s[Mm]\s*[-\d.]/) : row.trimEnd().length
    return [at < 0 ? row : `${row.slice(0, at)} ${AROUND}${row.slice(at)}`]
  }).join('\n')
}
/** The other way round, for Claude. */
export function unmarked(sketch: string) {
  const rows = sketch.split('\n'), isOne = (row: string) => row.split(/\s+/).includes(AROUND) && !/^\s*#/.test(row), around = rows.filter(isOne)
  return [...rows.filter(row => !isOne(row)), ...(around.length ? [AROUND.toUpperCase(), ...around.map(row => row.replace(` ${AROUND}`, ''))] : [])].join('\n')
}

function one(row: string): Item | undefined {
  const all = row.trim().split(/\s+/), words = all.filter(w => w !== AROUND), item = plain(words)
  return item && words.length < all.length ? { ...item, isAround: true } : item
}
function plain(words: string[]): Item | undefined {
  const [kind, colour] = words
  if (!palette[colour]) return
  const texture = words.find(w => textures.includes(w)), rest = words.slice(2).filter(w => w !== texture)
  if (kind === 'oval') {
    const [x, y, rx, ry, tilt = 0] = rest.map(w => number(w, -4000, 4000))
    return x === undefined || y === undefined || !(rx > 0) || !(ry > 0) ? undefined : { kind, colour, texture, x, y, rx, ry, tilt: tilt ?? 0 }
  }
  if (kind === 'dots') {
    const [r, ...at] = rest.join(' ').split(/[\s,]+/).map(w => number(w, -4000, 4000))
    const spots = []
    for (let i = 0; i + 1 < at.length && spots.length < 200; i += 2) if (at[i] !== undefined && at[i + 1] !== undefined) spots.push([at[i], at[i + 1]])
    return r > 0 && spots.length ? { kind, colour, r: Math.min(r, 80), spots } : undefined
  }
  const from = rest.findIndex(w => /^[Mm]/.test(w)), d = from < 0 ? '' : rest.slice(from).join(' ')
  if (d.length > 4000 || !/^[Mm][\d\s.,+\-MmLlHhVvCcSsQqTtAaZz]*\d[\d\s.,+\-MmLlHhVvCcSsQqTtAaZz]*$/.test(d)) return
  if (kind === 'shape') return { kind, colour, texture, d }
  if (kind !== 'limb' && kind !== 'line') return
  const [first, last] = (rest[0] ?? '').split('>'), width = number(first, 1, 500)
  if (from < 1 || width === undefined) return
  return { kind, colour, texture, d, width, end: number(last, 1, 500) ?? width }
}

/** Every line that can be read. While Claude is still writing, the unfinished last line is left out. */
export function readSketch(text: string, isWhole = true): Item[] {
  const rows = text.split('\n')
  if (!isWhole) rows.pop()
  return marked(rows.join('\n')).split('\n').map(one).filter(it => it !== undefined).slice(0, 400)
}

/** A drawing in fog, for whoever has to carry it on unseen: over the bare ground, or, with `rollMs`, rolling in from the side over the drawing as they saw it until now. */
export function fog(sketch: string, { ground, blur, strip, rollMs }: { ground: string; blur: number; strip: number; rollMs?: number }) {
  const [, width, height] = /width="(\d+)" height="(\d+)"/.exec(sketch)!, inside = sketch.replace(/^<svg /, '<svg x="0" y="0" ').replace(/width="\d+" height="\d+"/, 'width="1920" height="1080"')
  const puffs = (fill: string) => [20, 210, 400, 590, 780, 970, 1120].map((y, i) => `<circle cx="${1900 + (i % 2) * 190}" cy="${y}" r="${330 + (i % 3) * 60}" fill="url(#${fill})"/>`).join('')
  const puff = (id: string, colour: string, least: number) => `<radialGradient id="${id}"><stop offset="${least}" stop-color="${colour}"/><stop offset="1" stop-color="${colour}" stop-opacity="0"/></radialGradient>`
  const defs = `<filter id="fog" filterUnits="userSpaceOnUse" x="-300" y="-300" width="2520" height="1680"><feGaussianBlur stdDeviation="${blur}"/></filter>`, blurred = `<g filter="url(#fog)">${inside}</g>`
  const start = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 1920 1080"><defs>${defs}`
  if (!rollMs) return `${start}</defs>${blurred}</svg>`
  return start + puff('hole', '#fff', 0.45) + puff('wisp', '#cfc8dd', 0)
    + `<linearGradient id="under" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${strip}"><stop stop-color="${ground}" stop-opacity="0"/><stop offset="1" stop-color="${ground}"/></linearGradient>`
    + `<mask id="roll" maskUnits="userSpaceOnUse" x="0" y="0" width="1920" height="1080"><g class="roll"><rect x="-900" y="-300" width="2850" height="1680" fill="#fff"/>${puffs('hole')}</g></mask></defs>`
    + `<style>.roll{transform:translateX(600px);animation:roll ${rollMs}ms cubic-bezier(.4,0,.4,1)}@keyframes roll{from{transform:translateX(-2600px)}}</style>`
    + `<g mask="url(#roll)"><rect width="1920" height="1080" fill="url(#under)"/>${blurred}</g><g class="roll" opacity=".55">${puffs('wisp')}</g></svg>`
}

/** The live sketch, in pencil: see-through where nothing is drawn, faint where it meets the strip, its newest line drawing itself. */
export function pencil(items: Item[], { width, height, strip, paper, line: grey, fill, lights }: { width: number; height: number; strip: number; paper: string; line: string; fill: number; lights?: Record<string, readonly string[]> }) {
  const draw = (it: Item): string => {
    const tint = lights?.[it.colour]?.[1] ?? palette[it.colour]
    if (it.kind === 'line') return `<path d="${it.d}" stroke="${grey}" stroke-width="${Math.min(5, it.width)}"/>`
    if (it.kind === 'limb') {
      const w = Math.round((it.width + it.end) / 2)
      return `<path d="${it.d}" stroke="${grey}" stroke-width="${w + 6}"/><path d="${it.d}" stroke="${paper}" stroke-width="${w}"/><path d="${it.d}" stroke="${tint}" stroke-opacity="${fill}" stroke-width="${w}"/>`
    }
    if (it.kind === 'dots') return it.spots.map(([x, y]: number[]) => `<circle cx="${x}" cy="${y}" r="${it.r}" fill="${tint}" fill-opacity=".45" stroke="${grey}" stroke-width="2.5"/>`).join('')
    const face = (f: string) => it.kind === 'oval'
      ? `<ellipse cx="${it.x}" cy="${it.y}" rx="${it.rx}" ry="${it.ry}" transform="rotate(${(it.tilt * 180) / Math.PI} ${it.x} ${it.y})" ${f}/>`
      : `<path d="${it.d}" ${f}/>`
    return face(`fill="${paper}"`) + face(`fill="${tint}" fill-opacity="${fill}" stroke="${grey}" stroke-width="4"`)
  }
  let body = ''
  // what is around the thing is fainter
  items.forEach((it, i) => { const drawn = it.isAround ? `<g opacity=".6">${draw(it)}</g>` : draw(it); body += i === items.length - 1 ? `<g class="new">${drawn}</g>` : drawn })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 1920 1080" fill="none" stroke-linejoin="round">`
    + `<style>.new{animation:a .3s ease-out}@keyframes a{from{opacity:0}}</style>`
    + `<defs><linearGradient id="f" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient>`
    + `<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="1920" height="1080"><rect width="1920" height="${strip}" fill="url(#f)"/><rect y="${strip}" width="1920" height="1080" fill="#fff"/></mask></defs>`
    + `<g mask="url(#m)">${body}</g></svg>`
}
