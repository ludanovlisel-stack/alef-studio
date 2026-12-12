/**
 * Decorations for the sea below the home page's first screen, cut from the approved concept
 * (design-system/jaffa-world/below-concept.webp), enlarged ×4 with Real-ESRGAN (x4plus) beforehand:
 * the sea around them is made transparent (it is the page's own sea that shows), their open sides fade out.
 *   node scripts/jaffa-sea-deco.cjs <dir with bridge-x4.png, lantern-x4.png, bl-x4.png, br-x4.png> [check dir]
 */
const sharp = require("sharp")
const [, , DIR, CHECK] = process.argv
// which sides stay hard (they sit on the edge of the screen), and boxes to clear (text of the concept)
const PIECES = {
  bridge: { hard: ["right"] },
  lantern: { hard: ["left"], clear: [[105 * 4, 0, 1000, 93 * 4]] },
  bl: { hard: ["left", "bottom"] },
  br: { hard: ["right", "bottom"] },
}

;(async () => {
  for (const [name, o] of Object.entries(PIECES)) {
    const img = sharp(`${DIR}/${name}-x4.png`).removeAlpha()
    const { data, info } = await img.raw().toBuffer({ resolveWithObject: true })
    const { width: W, height: H } = info
    const a = Buffer.alloc(W * H)
    for (let i = 0; i < W * H; i++) {
      const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2]
      const lum = 0.3 * r + 0.59 * g + 0.11 * b
      // the sea: blue over red, and dark; rocks, stone, flowers and the lamp are not
      const blue = Math.min(1, Math.max(0, (b - r - 38) / 34))
      const dark = Math.min(1, Math.max(0, (150 - lum) / 55))
      a[i] = Math.round(255 * (1 - blue * dark))
    }
    for (const [x0, y0, x1, y1] of o.clear || []) for (let y = y0; y < Math.min(H, y1); y++) for (let x = x0; x < Math.min(W, x1); x++) a[y * W + x] = 0
    // soft open sides
    const F = Math.round(Math.min(W, H) * 0.16)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let f = 1
      if (!o.hard.includes("left")) f = Math.min(f, x / F)
      if (!o.hard.includes("right")) f = Math.min(f, (W - 1 - x) / F)
      if (!o.hard.includes("top")) f = Math.min(f, y / F)
      if (!o.hard.includes("bottom")) f = Math.min(f, (H - 1 - y) / F)
      a[y * W + x] = Math.round(a[y * W + x] * Math.max(0, Math.min(1, f)))
    }
    const alpha = await sharp(a, { raw: { width: W, height: H, channels: 1 } }).blur(1.6).extractChannel(0).raw().toBuffer()
    const rgba = Buffer.alloc(W * H * 4)
    for (let i = 0; i < W * H; i++) {
      rgba[i * 4] = data[i * 3]
      rgba[i * 4 + 1] = data[i * 3 + 1]
      rgba[i * 4 + 2] = data[i * 3 + 2]
      rgba[i * 4 + 3] = alpha[i]
    }
    const out = sharp(rgba, { raw: { width: W, height: H, channels: 4 } })
    const half = Math.round(W / 2)
    await out.clone().resize(half).webp({ quality: 86, alphaQuality: 90 }).toFile(`public/world/sea/${name}.webp`)
    if (CHECK) {
      const png = await out.clone().resize(half).png().toBuffer()
      const { height: hh } = await sharp(png).metadata()
      await sharp({ create: { width: half, height: hh, channels: 3, background: "#16405f" } }).composite([{ input: png }]).jpeg().toFile(`${CHECK}/${name}-check.jpg`)
    }
  }
})()
