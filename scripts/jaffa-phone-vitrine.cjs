/**
 * The first screen on a phone: the approved vertical vitrine (design-system/jaffa-world/phone-vitrine-clean.webp,
 * 864 × 1152), enlarged ×4 with Real-ESRGAN (x4plus) beforehand. The grey table under the glass stand is made
 * see-through, so the sea of the page shows under it.
 *   node scripts/jaffa-phone-vitrine.cjs <x4 png> [check.jpg]
 * Writes public/world/phone-vitrine.webp, @2x, @3x.
 */
const sharp = require("sharp")
const [, , X4, CHECK] = process.argv
const W = 864, H = 1152

;(async () => {
  // the stand (glass and its silver base), traced on the picture: everything below TOP outside it is the table
  const STAND = [[48, 60], [815, 60], [815, 930], [831, 952], [829, 992], [802, 1016], [745, 1052], [232, 1062], [165, 1062], [142, 1046], [38, 878], [38, 860]]
  const inside = (x, y) => {
    let c = false
    for (let i = 0, j = STAND.length - 1; i < STAND.length; j = i++) {
      const [xi, yi] = STAND[i], [xj, yj] = STAND[j]
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
    }
    return c
  }
  const TOP = 850
  const floor = new Uint8Array(W * H)
  for (let y = TOP; y < H; y++) for (let x = 0; x < W; x++) if (!inside(x + 0.5, y + 0.5)) floor[y * W + x] = 1
  // the table melts away from its far edge (TOP) down: no hard line where it starts
  const keep = Buffer.alloc(W * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x
    keep[i] = floor[i] ? Math.round(255 * Math.max(0, 1 - (y - TOP) / 70)) : 255
  }
  const write = async (w, q, file) => {
    const h = Math.round((w * H) / W)
    const rgb = await sharp(X4).removeAlpha().resize(w, h, { kernel: "lanczos3" }).raw().toBuffer()
    const al = await sharp(keep, { raw: { width: W, height: H, channels: 1 } }).blur(1.6).resize(w, h).extractChannel(0).raw().toBuffer()
    const rgba = Buffer.alloc(w * h * 4)
    for (let i = 0; i < w * h; i++) { rgba[i * 4] = rgb[i * 3]; rgba[i * 4 + 1] = rgb[i * 3 + 1]; rgba[i * 4 + 2] = rgb[i * 3 + 2]; rgba[i * 4 + 3] = al[i] }
    await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: q, alphaQuality: 90 }).toFile(file)
  }
  await write(864, 88, "public/world/phone-vitrine.webp")
  await write(1728, 82, "public/world/phone-vitrine@2x.webp")
  await write(2592, 76, "public/world/phone-vitrine@3x.webp")
  if (CHECK) await sharp("public/world/phone-vitrine.webp").flatten({ background: "#ff00ff" }).jpeg().toFile(CHECK)
})()
