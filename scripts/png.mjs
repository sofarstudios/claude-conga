// Tiny PNG reader/writer: 8-bit RGB(A) in, palette PNG out. No dependencies.
import zlib from 'node:zlib'
const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
const crcT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
const crc = b => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0 }
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8)
  out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc(body), body.length + 4)
  return out
}
export function decode(buf) {
  let p = 8, w, h, bpp, plte; const idat = []
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('latin1', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len)
    if (type === 'IHDR') {
      w = d.readUInt32BE(0); h = d.readUInt32BE(4)
      if (d[8] !== 8 || ![2, 3, 6].includes(d[9]) || d[12]) throw new Error('only 8-bit RGB, RGBA or palette PNGs')
      bpp = { 2: 3, 3: 1, 6: 4 }[d[9]]
    } else if (type === 'PLTE') plte = d
    else if (type === 'IDAT') idat.push(d)
    p += len + 12
  }
  const raw = zlib.inflateSync(Buffer.concat(idat)), s = w * bpp, px = Buffer.alloc(s * h)
  for (let y = 0; y < h; y++) {
    const f = raw[y * (s + 1)]
    for (let x = 0; x < s; x++) {
      const a = x >= bpp ? px[y * s + x - bpp] : 0, b = y ? px[(y - 1) * s + x] : 0, c = x >= bpp && y ? px[(y - 1) * s + x - bpp] : 0
      let pr = 0
      if (f === 1) pr = a; else if (f === 2) pr = b; else if (f === 3) pr = (a + b) >> 1
      else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c }
      px[y * s + x] = raw[y * (s + 1) + 1 + x] + pr
    }
  }
  const rgb = Buffer.alloc(w * h * 3)
  for (let i = 0; i < w * h; i++) for (let k = 0; k < 3; k++) rgb[i * 3 + k] = bpp === 1 ? plte[px[i] * 3 + k] : px[i * bpp + k]
  return { w, h, rgb }
}
export const crop = ({ w, rgb }, y, h) => ({ w, h, rgb: rgb.subarray(y * w * 3, (y + h) * w * 3) })
// Median cut. Share one palette between images whose edges must match exactly.
export function palette(rgb, max) {
  const seen = new Map()
  for (let i = 0; i < rgb.length; i += 3) { const k = (rgb[i] << 16) | (rgb[i + 1] << 8) | rgb[i + 2]; seen.set(k, (seen.get(k) ?? 0) + 1) }
  const range = pts => {
    let best = [0, 0]
    for (const s of [16, 8, 0]) { let lo = 255, hi = 0; for (const [k] of pts) { const v = (k >> s) & 255; if (v < lo) lo = v; if (v > hi) hi = v } if (hi - lo > best[0]) best = [hi - lo, s] }
    const n = pts.reduce((t, q) => t + q[1], 0)
    return { pts, s: best[1], score: best[0] * Math.sqrt(n) }
  }
  const boxes = [range([...seen])]
  while (boxes.length < max) {
    boxes.sort((a, b) => b.score - a.score)
    if (!boxes[0].score) break
    const { pts, s } = boxes.shift()
    pts.sort((a, b) => ((a[0] >> s) & 255) - ((b[0] >> s) & 255))
    const half = pts.reduce((t, q) => t + q[1], 0) / 2; let t = 0, i = 0
    while (i < pts.length - 1 && t < half) t += pts[i++][1]
    i = Math.max(1, i); boxes.push(range(pts.slice(0, i)), range(pts.slice(i)))
  }
  // The box's commonest colour, not its mean: flat areas keep their exact colour.
  return boxes.map(({ pts }) => { const k = pts.reduce((a, b) => (b[1] > a[1] ? b : a))[0]; return [k >> 16, (k >> 8) & 255, k & 255] })
}
export function encode({ w, h, rgb }, pal) {
  const memo = new Map(), raw = Buffer.alloc((w + 1) * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 3, k = (rgb[i] << 16) | (rgb[i + 1] << 8) | rgb[i + 2]
    let n = memo.get(k)
    if (n === undefined) { let d = Infinity; pal.forEach((c, j) => { const e = (c[0] - rgb[i]) ** 2 + (c[1] - rgb[i + 1]) ** 2 + (c[2] - rgb[i + 2]) ** 2; if (e < d) { d = e; n = j } }); memo.set(k, n) }
    raw[y * (w + 1) + 1 + x] = n
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 3
  return Buffer.concat([SIG, chunk('IHDR', ihdr), chunk('PLTE', Buffer.from(pal.flat())), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}
// Area average, so thin lines survive the smaller size.
export function shrink(src, w, h) {
  const rgb = Buffer.alloc(w * h * 3), fx = src.w / w, fy = src.h / h
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.floor(x * fx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * fx)), y0 = Math.floor(y * fy), y1 = Math.max(y0 + 1, Math.floor((y + 1) * fy))
    let r = 0, g = 0, b = 0, n = 0
    for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) { const i = (v * src.w + u) * 3; r += src.rgb[i]; g += src.rgb[i + 1]; b += src.rgb[i + 2]; n++ }
    const o = (y * w + x) * 3; rgb[o] = r / n; rgb[o + 1] = g / n; rgb[o + 2] = b / n
  }
  return { w, h, rgb }
}
