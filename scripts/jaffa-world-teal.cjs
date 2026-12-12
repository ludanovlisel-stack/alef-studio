/**
 * The archipelago in the studio's warm emerald: only the blue of the sea turns toward teal (islands, the fox,
 * lanterns keep their colours). Also its small map for the «Островки студии» widget and the fox for the logo.
 *   node scripts/jaffa-world-teal.cjs public/world
 */
const sharp = require("sharp")
const path = require("path")
const dir = process.argv[2] || "public/world"

async function teal(src, dst, quality) {
  const { data, info } = await sharp(path.join(dir, src)).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const out = Buffer.from(data)
  for (let i = 0; i < data.length; i += 3) {
    const r = data[i], g = data[i + 1], b = data[i + 2]
    // how much blue leads: the sea, not the stones or the fox
    const w = Math.max(0, Math.min(1, (b - Math.max(r, g * 0.85)) / 40))
    if (w <= 0) continue
    out[i + 1] = Math.min(255, g + (b - g) * 0.42 * w)
    out[i + 2] = Math.max(0, b - (b - g) * 0.18 * w)
  }
  await sharp(out, { raw: info }).webp({ quality, smartSubsample: true }).toFile(path.join(dir, dst))
  return out
}

;(async () => {
  await teal("archipelago.webp", "archipelago-teal.webp", 88)
  await teal("archipelago@2x.webp", "archipelago-teal@2x.webp", 80)
  // the map: the islands only (picture pixels 330–1630 × 70–700), twice the size it is shown at
  await sharp(path.join(dir, "archipelago-teal.webp")).extract({ left: 330, top: 70, width: 1300, height: 630 })
    .resize(720, 349).webp({ quality: 82 }).toFile(path.join(dir, "archipelago-map.webp"))
  // the fox of the logo: her face, round
  const circle = Buffer.from('<svg width="128" height="128"><circle cx="64" cy="64" r="64" fill="#fff"/></svg>')
  await sharp(path.join(dir, "fox-still.webp")).extract({ left: 117, top: 28, width: 130, height: 130 }).resize(128, 128)
    .composite([{ input: circle, blend: "dest-in" }]).webp({ quality: 86 }).toFile(path.join(dir, "fox-mark.webp"))
  console.log("done")
})()
