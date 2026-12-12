// Makes the AVIF copies of the room paintings (public/world/<room>.avif and <room>@2x.avif) from the approved WebP
// files, which stay as the fallback for browsers without AVIF (iOS before 16.4). Quality 55 was chosen with the
// teacher on 12.12.2026: half the weight, the look the same at full size. Run from alef-studio: node docs/world-avif/make-room-avif.cjs
const sharp = require("sharp")
const fs = require("fs")
const ROOMS = ["bookshop", "library", "lessons", "teacher", "reception", "lounge", "study", "booking", "cafe"]
;(async () => {
  let before = 0, after = 0
  for (const r of ROOMS) {
    for (const s of ["", "@2x"]) {
      const src = `public/world/${r}${s}.webp`, out = `public/world/${r}${s}.avif`
      const b = await sharp(src).avif({ quality: 55, effort: 5, chromaSubsampling: "4:2:0" }).toBuffer()
      fs.writeFileSync(out, b)
      const w = fs.statSync(src).size
      before += w; after += b.length
      console.log(`${r}${s}: ${Math.round(w / 1024)} KB → ${Math.round(b.length / 1024)} KB`)
    }
  }
  console.log(`all: ${Math.round(before / 1024)} KB → ${Math.round(after / 1024)} KB`)
})()
