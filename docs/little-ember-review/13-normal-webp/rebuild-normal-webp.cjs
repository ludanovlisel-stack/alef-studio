// Re-encodes the fox's two JPEG normal maps as WebP and writes a new GLB. Geometry, animation and the other
// textures are copied byte for byte; only the binary chunk is re-packed so the offsets stay right.
// Usage (from alef-studio): node ember-webp.cjs in.glb out.glb [quality]
const fs = require("fs")
const sharp = require(require.resolve("sharp", { paths: [process.cwd()] }))
const [inp, out, q = "90"] = process.argv.slice(2)
;(async () => {
  const b = fs.readFileSync(inp)
  const jsonLen = b.readUInt32LE(12)
  const j = JSON.parse(b.slice(20, 20 + jsonLen).toString())
  const bin = b.slice(20 + jsonLen + 8, 20 + jsonLen + 8 + b.readUInt32LE(20 + jsonLen))

  // Every place in buffer 0: plain buffer views and the compressed data of meshopt views
  const regions = []
  j.bufferViews.forEach((v, i) => {
    if (v.buffer === 0) regions.push({ obj: v, start: v.byteOffset ?? 0, len: v.byteLength, view: i })
    const m = v.extensions?.EXT_meshopt_compression
    if (m && m.buffer === 0) regions.push({ obj: m, start: m.byteOffset ?? 0, len: m.byteLength })
  })
  regions.sort((a, b2) => a.start - b2.start)
  for (let i = 1; i < regions.length; i++) if (regions[i].start < regions[i - 1].start + regions[i - 1].len) throw new Error("overlap")

  // New bytes for the JPEG images
  const replace = new Map()
  for (const im of j.images) {
    if (im.mimeType !== "image/jpeg") continue
    const v = j.bufferViews[im.bufferView]
    const src = bin.slice(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)
    const webp = await sharp(src).webp({ quality: Number(q), effort: 6 }).toBuffer()
    console.log(`${im.name}: jpeg ${Math.round(src.length / 1024)} KB → webp ${Math.round(webp.length / 1024)} KB`)
    replace.set(im.bufferView, webp)
    im.mimeType = "image/webp"
  }
  // Textures that used those images directly now point at them through EXT_texture_webp (required already)
  for (const t of j.textures) {
    if (t.source !== undefined && j.images[t.source].mimeType === "image/webp") {
      t.extensions = { ...(t.extensions ?? {}), EXT_texture_webp: { source: t.source } }
      delete t.source
    }
  }

  const parts = []; let off = 0
  for (const r of regions) {
    const data = r.view !== undefined && replace.has(r.view) ? replace.get(r.view) : bin.slice(r.start, r.start + r.len)
    const pad = (4 - (off % 4)) % 4
    if (pad) { parts.push(Buffer.alloc(pad)); off += pad }
    r.obj.byteOffset = off; r.obj.byteLength = data.length
    parts.push(data); off += data.length
  }
  const pad = (4 - (off % 4)) % 4; if (pad) { parts.push(Buffer.alloc(pad)); off += pad }
  const newBin = Buffer.concat(parts)
  j.buffers[0].byteLength = newBin.length

  let json = Buffer.from(JSON.stringify(j))
  const jpad = (4 - (json.length % 4)) % 4; json = Buffer.concat([json, Buffer.alloc(jpad, 0x20)])
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4)
  const total = 12 + 8 + json.length + 8 + newBin.length; head.writeUInt32LE(total, 8)
  const jh = Buffer.alloc(8); jh.writeUInt32LE(json.length, 0); jh.writeUInt32LE(0x4e4f534a, 4)
  const bh = Buffer.alloc(8); bh.writeUInt32LE(newBin.length, 0); bh.writeUInt32LE(0x004e4942, 4)
  fs.writeFileSync(out, Buffer.concat([head, jh, json, bh, newBin]))
  console.log(`${inp} ${Math.round(b.length / 1024)} KB → ${out} ${Math.round(total / 1024)} KB`)
})().catch((e) => { console.error(e); process.exit(1) })
