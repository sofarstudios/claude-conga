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

/** How much of the drawing above fits over the page of a turn, in rows: all of it but the strip, or what the panel has left. The page itself is never made smaller for it. */
export function hazeRows(pageRows: number, bodyRows: number, stripHeight: number, pageHeight: number) {
  const whole = pageRows * (1 - stripHeight / pageHeight), shown = Math.min(whole, bodyRows - pageRows)
  return { whole, shown: shown < 3 ? 0 : shown }
}

/** The blurred drawing above as the panel shows it, which is the last `shown` of its height: that has a soft top edge, over the room out of focus. */
export const hazeSvg = (webp: string, width: number, height: number, shown: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${Math.round(height - shown * 0.94)}" y2="${Math.round(height - shown * 0.38)}"><stop stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="m"><rect width="${width}" height="${height}" fill="url(#g)"/></mask><image mask="url(#m)" width="${width}" height="${height}" preserveAspectRatio="none" href="data:image/webp;base64,${webp}"/></svg>`

/** Sets writing off from what is blurred behind it, in the colour of the page. */
export const haloOf = (colour: string) => `<filter id="halo-${colour.slice(1)}" x="-20%" y="-30%" width="140%" height="160%"><feMorphology in="SourceAlpha" operator="dilate" radius="4"/><feGaussianBlur stdDeviation="9" result="b"/><feFlood flood-color="${colour}"/><feComposite in2="b" operator="in" result="c"/><feMerge><feMergeNode in="c"/><feMergeNode in="c"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`
export const inHalo = (colour: string) => `filter="url(#halo-${colour.slice(1)})"`

/** A note in handwriting on the bare paper, with an arrow up to the strip if there is one. Its last line is underlined, but not in a halo. 600 by 290, drawn `width` wide. `halo` is what is behind it, where that is not bare: it sets the writing off. */
export function handNote(lines: readonly string[], width: number, colour: string, hasStrip = true, halo?: string) {
  const pen = `fill="none" stroke="${colour}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"`
  const text = lines.map((line, i) => `<text x="318" y="${128 + i * 48}" text-anchor="middle">${line.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`).join('')
  const under = 128 + (lines.length - 1) * 48 + 14
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${Math.round((width * 290) / 600)}" viewBox="0 0 600 290">${halo ? haloOf(halo) : ''}<g transform="rotate(-2.5 300 145)"${halo ? ` ${inHalo(halo)}` : ''}>`
    + (hasStrip ? `<path ${pen} d="M120 120C86 115 68 92 80 69C87 55 99 43 111 27"/><path ${pen} d="M92 36C99 33 106 30 112 25C113 34 115 42 118 50"/>` : '')
    + `<g font-family="Bradley Hand, Segoe Print, Noteworthy, Comic Neue, cursive" font-weight="700" font-size="35" fill="${colour}">${text}</g>`
    + (halo ? '</g></svg>' : `<path ${pen} d="M166 ${under}C230 ${under - 6} 300 ${under + 4} 368 ${under - 2}S446 ${under - 5} 474 ${under}"/></g></svg>`)
}
