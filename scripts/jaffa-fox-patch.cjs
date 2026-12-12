/**
 * The terrace of the panorama without its painted fox (public/world/panorama-fox-patch.webp): shown under the 3D
 * Little Ember only. The fox is painted out by a harmonic fill from the terrace around her, at four times the size.
 *   node scripts/jaffa-fox-patch.cjs <the panorama x4 png> [check.png]
 */
const sharp = require("sharp")
const X4 = process.argv[2]
// the patch (pixels of the panorama) and the painted fox inside it, as a few boxes
const P = { x: 500, y: 430, w: 76, h: 70 }
const FOX = [[524, 444, 559, 478], [519, 468, 554, 495], [508, 456, 534, 494]]

;(async () => {
  const k = 4, W = P.w * k, H = P.h * k
  const { data } = await sharp(X4).removeAlpha().extract({ left: P.x * k, top: P.y * k, width: W, height: H }).raw().toBuffer({ resolveWithObject: true })
  // solve on a 2x grid (fast enough), then bring it back to 4x
  const s = 2, w = W / s, h = H / s
  const small = await sharp(data, { raw: { width: W, height: H, channels: 3 } }).resize(w, h, { kernel: "lanczos3" }).raw().toBuffer()
  const hole = new Uint8Array(w * h)
  for (const [x0, y0, x1, y1] of FOX) for (let y = (y0 - P.y) * 2; y < (y1 - P.y) * 2; y++) for (let x = (x0 - P.x) * 2; x < (x1 - P.x) * 2; x++) if (x > 0 && y > 0 && x < w - 1 && y < h - 1) hole[y * w + x] = 1
  const f = Float32Array.from(small)
  for (let it = 0; it < 4000; it++) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (!hole[y * w + x]) continue
    for (let c = 0; c < 3; c++) { const i = (y * w + x) * 3 + c; f[i] = (f[i - 3] + f[i + 3] + f[i - w * 3] + f[i + w * 3]) / 4 }
  }
  const out = Buffer.alloc(w * h * 3)
  for (let i = 0; i < out.length; i++) out[i] = Math.max(0, Math.min(255, Math.round(f[i] + (Math.random() - 0.5) * 3)))
  const filled = await sharp(out, { raw: { width: w, height: h, channels: 3 } }).resize(W, H, { kernel: "lanczos3" }).png().toBuffer()
  // the fill goes only where the fox was (a soft edge), the sharp terrace stays elsewhere
  const m = Buffer.alloc(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let on = 0
    for (let d = -3; d <= 3 && !on; d++) for (let e = -3; e <= 3 && !on; e++) { const X = x + e, Y = y + d; if (X >= 0 && Y >= 0 && X < w && Y < h && hole[Y * w + X]) on = 1 }
    m[y * w + x] = on ? 255 : 0
  }
  const mask = await sharp(m, { raw: { width: w, height: h, channels: 1 } }).resize(W, H).blur(5).raw().toBuffer()
  const top = await sharp(filled).removeAlpha().joinChannel(mask, { raw: { width: W, height: H, channels: 1 } }).png().toBuffer()
  // the patch itself melts into the picture at its edges
  const edge = Buffer.alloc(W * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.min(x, y, W - 1 - x, H - 1 - y); edge[y * W + x] = Math.min(255, Math.round((d / 18) * 255)) }
  const merged = await sharp(data, { raw: { width: W, height: H, channels: 3 } }).composite([{ input: top }]).removeAlpha().raw().toBuffer()
  const patch = await sharp(merged, { raw: { width: W, height: H, channels: 3 } }).joinChannel(edge, { raw: { width: W, height: H, channels: 1 } })
  await patch.clone().webp({ quality: 90, alphaQuality: 90 }).toFile("public/world/panorama-fox-patch.webp")
  if (process.argv[3]) await sharp(merged, { raw: { width: W, height: H, channels: 3 } }).resize(W * 2).png().toFile(process.argv[3])
})()
