// Pure sums: how big a tile is in cells, and which tiles may hold their pixels.
export type Cell = { width: number; height: number }
export type Tile = { id: string; file?: string; bytes: number }

/**
 * The app fits a picture inside its box of cells, keeping its shape. So the box is
 * always a little too WIDE: height then decides, and no gap can open between tiles.
 * The picture comes out up to one row's worth wider than the pane; the sides are cropped.
 */
export function tileBox(bodyColumns: number, cell: Cell) {
  const SPARE = 3
  const perRow = (cell.height * 16) / 9 / cell.width // columns of picture per row of height
  let rows = Math.max(1, Math.ceil(bodyColumns / perRow))
  const cap = Math.floor((255 - SPARE) / perRow) // an Image is at most 255 columns
  const isCapped = rows > cap
  if (isCapped) rows = cap
  const columns = Math.min(255, Math.ceil(rows * perRow) + SPARE)
  return { rows, columns, left: (bodyColumns - columns) / 2, isCapped }
}

/** The box of cells in which a picture of this shape covers a pane, with the overhang cropped. Too wide, as above, so height decides. */
export function coverBox(bodyColumns: number, bodyRows: number, cell: Cell, picture: { width: number; height: number }) {
  const perRow = (cell.height * picture.width) / picture.height / cell.width
  const rows = Math.min(255, Math.ceil(Math.max(bodyRows, bodyColumns / perRow)))
  const columns = Math.min(255, Math.ceil(rows * perRow) + 3)
  return { rows, columns, left: (bodyColumns - columns) / 2 }
}

/** Nearest to the middle of the view first, until the byte budget is spent. */
export function tilesToLoad(tiles: Tile[], middle: number, budget: number): Set<string> {
  const near = tiles
    .map((tile, i) => ({ tile, far: Math.abs(i + 0.5 - middle) }))
    .sort((a, b) => a.far - b.far)
  const chosen = new Set<string>()
  let spent = 0
  for (const { tile } of near) {
    if (spent + tile.bytes > budget) break
    spent += tile.bytes
    chosen.add(tile.id)
  }
  return chosen
}

/**
 * The Start button's face, `width` by `height` pixels, with lettering that grows with it. `pressed` is dark and pushed
 * in, for a blink; a number is how many dots follow the words, which keep their place as the dots come and go.
 */
export function startFace(text: string, width: number, height: number, state: 'rest' | 'pressed' | number = 'rest') {
  const size = Math.round(height * 0.45)
  const round = Math.round(height * 0.22)
  const isPressed = state === 'pressed'
  const dots = typeof state === 'number' ? [0, 1, 2].map(i => `<tspan fill-opacity="${i < state ? 1 : 0}">.</tspan>`).join('') : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
    + (isPressed ? `<g transform="translate(${width * 0.025} ${height * 0.025}) scale(0.95)">` : '<g>')
    + `<rect width="${width}" height="${height}" rx="${round}" fill="${isPressed ? '#7d3519' : '#c6613f'}"/>`
    + `<text x="50%" y="50%" dy="0.35em" text-anchor="middle" font-family="-apple-system, system-ui, sans-serif" font-weight="700" font-size="${size}" fill="${isPressed ? '#f3cdbd' : '#fff'}">${text}${dots}</text></g></svg>`
}

/** The start screen's headline, on one line across `width` pixels. */
export function headline(text: string, width: number) {
  const size = Math.round(width * 0.06)
  const height = Math.round(size * 1.4)
  const safe = text.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  return {
    height,
    source: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
      + `<text x="50%" y="50%" dy="0.35em" text-anchor="middle" font-family="-apple-system, system-ui, sans-serif" font-weight="700" font-size="${size}" fill="#000">${safe}</text></svg>`,
  }
}

/** The disco ball above the headline, a fifth of the pane wide or as big as there is room for; nothing where it would be tiny. */
export function ballBox(bodyColumns: number, rowsAbove: number, headlineHeight: number, cell: Cell) {
  const room = Math.floor(rowsAbove - headlineHeight / cell.height - 1)
  const rows = Math.min(room, Math.round((bodyColumns * cell.width * 0.2) / cell.height))
  return rows < 3 ? undefined : { rows, columns: Math.round((rows * cell.height) / cell.width) }
}
