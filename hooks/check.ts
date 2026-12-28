// /conga-check: plays two small pieces through the real Chrome, without Claude, and looks at what came out. A working copy only.
import type { EngineInterface } from 'claude-code'
import { config } from '../config'
import { clear, dataDir } from './files'
import { style } from './style'
import { inChrome, ink, join, start, type Made } from './picture'

export async function check($: EngineInterface): Promise<string> {
  const data = await dataDir($), work = `${data}/check`, tall = 103
  if ((await $.fs.list(data).catch(() => [])).some(f => ['line.json', 'pieces', 'tiles'].includes(f.name))) return 'This working copy has a conga line in it. Check in a copy without one.'
  const must = (made: Made) => { if (!made.ok) throw new Error(made.error) }
  const look = async (file: string, points: number[][]) => (await inChrome($, { job: 'look', points, picture: (await $.fs.read(file, { as: 'bytes' })).base64 })).colours as number[][]
  try {
    // Two pieces, each carrying on from the one before.
    for (const n of [1, 2]) {
      const dir = `${work}/${n}`, sketch = 'limb green 90 lattice M400 0C500 400 900 500 900 1150\nshape yellow M600 300L1100 300L900 800Z\ndots pink 20 200 200 300 300\n'
      must(await start($, n === 1 ? undefined : 'pieces/0001', tall, dir))
      const edges = await $.fs.read(`${dir}/edges.txt`)
      if (!(n === 1 ? /\. red, 1[23]\dpx wide, starts M\d+ 0L/ : /\. green, \d+px wide, starts M/).test(edges)) throw new Error('What crosses the fold was not found: ' + edges)
      await $.fs.write(`${dir}/v1.txt`, sketch)
      must(await ink($, sketch, dir, 1))
      must(await join($, dir, 1, tall))
    }
    const line = JSON.parse(await $.fs.read(`${data}/line.json`)), height = config.full.height * 2 - tall
    if (line.pieces.length !== 2 || line.height !== height) throw new Error(`The line came out ${line.height}px tall with ${line.pieces.length} pieces, not ${height}px with 2.`)
    // The first tile ends with the start of the second piece; the second holds the rest, then bare paper.
    const [end] = await look(`${data}/tiles/0002-full.png`, [[1500, 1000]]), paper = [1, 3, 5].map(i => parseInt(style.ground.slice(i, i + 2), 16))
    if (end!.some((v, i) => v !== paper[i])) throw new Error(`Below the last piece is not bare paper: ${end}`)

    // Several strokes on one line stay apart, and a thick one keeps its colour.
    const dir = `${work}/2`
    must(await ink($, 'line yellow 40 M300 500h200M1300 500h200\nline dark 40 M300 800l200 0m800 0l200 0\nline dark 20 M300 1000h1200\n', dir, 2))
    const [gap, gap2, thick] = await look(`${dir}/v2-full.png`, [[900, 500], [900, 800], [400, 500]])
    if (gap![0]! < 200 || gap2![0]! < 200) throw new Error('Separate strokes were joined into one.')
    if (thick![0]! < 150 || thick![0]! - thick![2]! < 60) throw new Error(`A thick yellow line lost its colour: ${thick}`)

    // A broad body cut by the edge is handed over whole, even when it covers more of the row than the paper does.
    const block = await inChrome($, { job: 'start', stripHeight: tall }, 'shape cream M400 300L1600 300L1600 1150L400 1150Z\nshape green M900 800L1050 800L1050 1150L900 1150Z\n')
    if (!/^1\. a cream BLOCK, 1[12]\d\dpx wide: left side M\d+ 0L\d+ 103, right side .*inside it green from x \d+ to \d+$/.test(block['edges.txt'])) throw new Error('A broad body was not handed over whole: ' + block['edges.txt'])
    return 'All good: two pieces drawn and joined.'
  } catch (error) {
    return 'FAILED: ' + String((error as Error)?.message ?? error)
  } finally {
    for (const made of ['check', 'pieces', 'tiles']) await clear($, `${data}/${made}`)
    await $.fs.remove(`${data}/line.json`).catch(() => {})
  }
}
