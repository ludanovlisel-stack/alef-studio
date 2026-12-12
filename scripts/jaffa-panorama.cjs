/**
 * The panorama of the home page: the approved picture (design-system/jaffa-world/panorama-clean.webp, 1344 × 756),
 * made four times sharper by Real-ESRGAN x4plus (its result is the first argument), with the grey placeholder bars
 * of the left column painted out (harmonic fill under a soft edge), so the real words stand on clear glass.
 * The grey table under the glass box is made see-through, so the sea of the page goes on under it.
 * Writes public/world/panorama.webp, @2x, @3x and panorama-map.webp (the small map of «Островки студии», for phones).
 *   node scripts/jaffa-panorama.cjs <x4 png>
 */
const sharp = require("sharp")
const SRC = "design-system/jaffa-world/panorama-clean.webp"
const X4 = process.argv[2]
// the placeholder bars, in pixels of the picture (with a margin)
const BARS = [[72, 166, 361, 210], [72, 209, 312, 254], [72, 267, 345, 295], [72, 292, 287, 321]]

;(async () => {
  const { data, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height
  const hole = new Uint8Array(W * H)
  for (const [x0, y0, x1, y1] of BARS) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) hole[y * W + x] = 1
  // the region to solve: the bars and a frame around them
  const R = [60, 150, 375, 335]
  const f = new Float32Array(W * H * 3)
  for (let i = 0; i < W * H * 3; i++) f[i] = data[i]
  // start from the rows' edges, then relax (Jacobi) inside the holes
  for (let y = R[1]; y <= R[3]; y++) {
    let a = -1
    for (let x = R[0]; x <= R[2]; x++) {
      if (hole[y * W + x] && a < 0) a = x - 1
      if (!hole[y * W + x] && a >= 0) {
        for (let k = a + 1; k < x; k++) { const t = (k - a) / (x - a); for (let c = 0; c < 3; c++) f[(y * W + k) * 3 + c] = f[(y * W + a) * 3 + c] * (1 - t) + f[(y * W + x) * 3 + c] * t }
        a = -1
      }
    }
  }
  for (let it = 0; it < 1500; it++) {
    for (let y = R[1]; y <= R[3]; y++) for (let x = R[0]; x <= R[2]; x++) {
      if (!hole[y * W + x]) continue
      for (let c = 0; c < 3; c++) {
        const i = (y * W + x) * 3 + c
        f[i] = (f[i - 3] + f[i + 3] + f[i - W * 3] + f[i + W * 3]) / 4
      }
    }
  }
  // the filled picture, 1x; its patch, four times larger, goes into the sharp one with a soft edge
  const fill = Buffer.alloc(W * H * 3)
  for (let i = 0; i < W * H * 3; i++) fill[i] = Math.max(0, Math.min(255, Math.round(f[i] + (Math.random() - 0.5) * 1.6)))
  const [px, py, pw, ph] = [R[0], R[1], R[2] - R[0] + 1, R[3] - R[1] + 1]
  const patch = await sharp(fill, { raw: { width: W, height: H, channels: 3 } }).extract({ left: px, top: py, width: pw, height: ph })
    .resize(pw * 4, ph * 4, { kernel: "lanczos3" }).png().toBuffer()
  // the mask: the holes, grown and blurred
  const m = Buffer.alloc(pw * ph)
  for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
    let on = 0
    for (let dy = -2; dy <= 2 && !on; dy++) for (let dx = -2; dx <= 2 && !on; dx++) { const X = px + x + dx, Y = py + y + dy; if (hole[Y * W + X]) on = 1 }
    m[y * pw + x] = on ? 255 : 0
  }
  const mask = await sharp(m, { raw: { width: pw, height: ph, channels: 1 } }).resize(pw * 4, ph * 4).blur(6).raw().toBuffer()
  const patchRGBA = await sharp(patch).removeAlpha().joinChannel(mask, { raw: { width: pw * 4, height: ph * 4, channels: 1 } }).png().toBuffer()
  const big = await sharp(X4).removeAlpha().composite([{ input: patchRGBA, left: px * 4, top: py * 4 }]).png().toBuffer()
  // the grey table under the glass box (bottom right) becomes see-through: the page's sea shows there instead
  const one = await sharp(big).resize(1344, 756, { kernel: "lanczos3" }).raw().toBuffer()
  const like = new Uint8Array(W * H)
  for (let i = 0; i < W * H; i++) {
    const r = one[i * 3], g = one[i * 3 + 1], b = one[i * 3 + 2]
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = 0.3 * r + 0.59 * g + 0.11 * b
    like[i] = mx - mn < 34 && l < 118 && l > 14 ? 1 : 0
  }
  const floor = new Uint8Array(W * H)
  const q = []
  for (const [x, y] of [[W - 3, H - 2], [W - 3, 700], [1000, H - 3]]) { const i = y * W + x; if (like[i]) { floor[i] = 1; q.push(i) } }
  while (q.length) {
    const i = q.pop(), x = i % W, y = (i / W) | 0
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X = x + dx, Y = y + dy
      if (X < 0 || Y < 560 || X >= W || Y >= H) continue
      const j = Y * W + X
      if (!floor[j] && like[j]) { floor[j] = 1; q.push(j) }
    }
  }
  const keep = Buffer.alloc(W * H)
  for (let i = 0; i < W * H; i++) keep[i] = floor[i] ? 0 : 255
  const write = async (w, h, q, file) => {
    const rgb = await sharp(big).resize(w, h, { kernel: "lanczos3" }).raw().toBuffer()
    const al = await sharp(keep, { raw: { width: W, height: H, channels: 1 } }).blur(1.4).resize(w, h).extractChannel(0).raw().toBuffer()
    const rgba = Buffer.alloc(w * h * 4)
    for (let i = 0; i < w * h; i++) { rgba[i * 4] = rgb[i * 3]; rgba[i * 4 + 1] = rgb[i * 3 + 1]; rgba[i * 4 + 2] = rgb[i * 3 + 2]; rgba[i * 4 + 3] = al[i] }
    await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: q, alphaQuality: 90 }).toFile(file)
  }
  await write(1344, 756, 90, "public/world/panorama.webp")
  await write(2688, 1512, 84, "public/world/panorama@2x.webp")
  await write(4032, 2268, 78, "public/world/panorama@3x.webp")
  await sharp(big).extract({ left: 4224, top: 1280, width: 824, height: 448 }).resize(412, 224, { kernel: "lanczos3" }).webp({ quality: 88 }).toFile("public/world/panorama-map.webp")
  await sharp(big).extract({ left: 200, top: 560, width: 1600, height: 800 }).resize(800).jpeg({ quality: 85 }).toFile(process.argv[3] || "panorama-check.jpg")
})()
