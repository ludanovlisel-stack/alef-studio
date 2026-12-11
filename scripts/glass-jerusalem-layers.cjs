// Splits the approved «Glass Jerusalem» mock-up into clean layers:
//   back.webp  — the island and the city with the sky, the painted glass, labels and buttons removed (transparent)
//   front.webp — only what stands in front of the glass (book shop, café, stairs, door, terrace, base)
//   thumb-*.webp — the three miniatures from the menu card
// Usage (from the project folder): node scripts/glass-jerusalem-layers.cjs design-system/glass-jerusalem/reference.webp public/home/glass
const path = require("path")
const sharp = require("sharp")
const [, , REF, OUT] = process.argv

;(async () => {
  const { data: src, info } = await sharp(REF).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height, N = W * H
  const at = (x, y) => (y * W + x) * 3
  // The painted left edge of the glass runs over the vines (x 58 → 64 from y 690 to 910): paint it out
  for (let y = 690; y <= 912; y++) {
    const lx = Math.round(58 + ((y - 700) / 200) * 6)
    const a = at(lx - 4, y), b = at(lx + 4, y)
    for (let x = lx - 3; x <= lx + 3; x++) {
      const t = (x - (lx - 4)) / 8, o = at(x, y)
      for (let c = 0; c < 3; c++) src[o + c] = Math.round(src[a + c] * (1 - t) + src[b + c] * t)
    }
  }

  // 1. Places that are certainly not city: the painted header and title, the menu card, the glass edges
  const forced = new Uint8Array(N)
  const rect = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) forced[y * W + x] = 1 }
  rect(40, 60, 975, 346)     // header, navigation, title (above the towers)
  rect(86, 346, 432, 655)    // menu card (sky behind it)
  rect(86, 655, 342, 716)    // the card's lower rows (thumbnail and sky)
  rect(40, 60, 57, 724)      // left glass edge
  rect(955, 60, 975, 814)    // right glass edge

  // 2. Flood the sky and the floor from the borders and the forced places: smooth, violet-ish colours only
  const bg = new Uint8Array(N)
  const q = new Int32Array(N); let qh = 0, qt = 0
  const push = (i) => { if (!bg[i]) { bg[i] = 1; q[qt++] = i } }
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x) }
  for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1) }
  for (let i = 0; i < N; i++) if (forced[i]) push(i)
  const skyish = (o) => src[o + 2] >= src[o + 1] + 6 // violet and lilac: blue above green; stone, leaves, gold are not
  while (qh < qt) {
    const i = q[qh++], x = i % W, y = (i / W) | 0, o = i * 3
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue
      const j = ny * W + nx
      if (bg[j]) continue
      const p = j * 3
      const d = Math.max(Math.abs(src[p] - src[o]), Math.abs(src[p + 1] - src[o + 1]), Math.abs(src[p + 2] - src[o + 2]))
      if (forced[j] || (d <= 7 && skyish(p))) push(j)
    }
  }
  // Small islands of "city" left inside the sky (specks of the painted UI): drop them
  {
    const seen = new Uint8Array(N)
    for (let s = 0; s < N; s++) {
      if (bg[s] || seen[s]) continue
      const comp = []; const st = [s]; seen[s] = 1
      while (st.length) {
        const i = st.pop(); comp.push(i)
        const x = i % W, y = (i / W) | 0
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue
          const j = ny * W + nx
          if (!bg[j] && !seen[j]) { seen[j] = 1; st.push(j) }
        }
      }
      if (comp.length < 400) for (const i of comp) bg[i] = 1
    }
  }

  // 3. The sky colour behind every pixel: a normalised blur of the sky alone
  const skyRGB = Buffer.alloc(N * 3), skyM = Buffer.alloc(N)
  for (let i = 0; i < N; i++) { if (bg[i] && !forced[i]) { skyRGB[i * 3] = src[i * 3]; skyRGB[i * 3 + 1] = src[i * 3 + 1]; skyRGB[i * 3 + 2] = src[i * 3 + 2]; skyM[i] = 255 } }
  const blur = async (buf, ch) => sharp(buf, { raw: { width: W, height: H, channels: ch } }).blur(18).raw().toBuffer()
  const bRGB = await blur(skyRGB, 3), bM = await blur(skyM, 1)

  // 4. Soft edges: near the border of the sky, alpha from the distance to the sky colour, colour un-mixed
  const out = Buffer.alloc(N * 4)
  const near = new Uint8Array(N)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x
    if (bg[i]) continue
    for (let dy = -2; dy <= 2 && !near[i]; dy++) for (let dx = -2; dx <= 2; dx++) {
      const nx = x + dx, ny = y + dy
      if (nx >= 0 && ny >= 0 && nx < W && ny < H && bg[ny * W + nx]) { near[i] = 1; break }
    }
  }
  for (let i = 0; i < N; i++) {
    const o = i * 3, w = bM[i] / 255
    if (bg[i]) { out[i * 4 + 3] = 0; continue }
    let a = 1
    const s = w > 0.02 ? [bRGB[o] / w, bRGB[o + 1] / w, bRGB[o + 2] / w] : null
    if (near[i] && s) {
      const d = Math.hypot(src[o] - s[0], src[o + 1] - s[1], src[o + 2] - s[2])
      a = Math.min(1, Math.max(0, (d - 8) / 46))
    }
    for (let c = 0; c < 3; c++) {
      let v = src[o + c]
      if (a < 1 && s) v = (v - (1 - a) * s[c]) / Math.max(a, 0.05)
      out[i * 4 + c] = Math.max(0, Math.min(255, Math.round(v)))
    }
    out[i * 4 + 3] = Math.round(a * 255)
  }
  // The stone base is lilac like the floor: keep it by its outline (the flood cannot tell them apart)
  const base = [[24,1000],[990,1000],[1000,1180],[1006,1236],[1006,1338],[1000,1362],[988,1383],[950,1398],[900,1410],[800,1426],[700,1439],[600,1448],[500,1455],[400,1463],[300,1470],[200,1478],[100,1474],[52,1453],[26,1424],[19,1394]]
  const bsvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><filter id="f"><feGaussianBlur stdDeviation="1.2"/></filter><polygon points="${base.map((p) => p.join(",")).join(" ")}" fill="#fff" filter="url(#f)"/></svg>`
  const bmask = await sharp(Buffer.from(bsvg)).extractChannel(0).raw().toBuffer()
  for (let i = 0; i < N; i++) if (bmask[i] > out[i * 4 + 3]) {
    const a = bmask[i] / 255, o = i * 3
    // inside the outline the true colour; on its soft edge un-mix it from the floor below
    for (let c = 0; c < 3; c++) out[i * 4 + c] = src[o + c]
    out[i * 4 + 3] = bmask[i]
  }
  const back = sharp(out, { raw: { width: W, height: H, channels: 4 } })
  await back.clone().webp({ quality: 86, alphaQuality: 90, effort: 6 }).toFile(path.join(OUT, "back.webp"))
  await back.clone().png().toFile(path.join(OUT, "back.png"))

  // 5. The front: everything below the roof line of the buildings that stand before the glass
  const roof = [
    [0, 0], [40, 0], [40, 742], [60, 732], [90, 722], [130, 716], [166, 720], [176, 740], [204, 740], [216, 728], [232, 726], [262, 724],
    [300, 725], [332, 724], [350, 720], [380, 718], [412, 716], [432, 712], [452, 690], [478, 670], [510, 660],
    [545, 656], [585, 659], [620, 670], [642, 690], [652, 700], [700, 699], [726, 700], [748, 708], [790, 712],
    [800, 744], [905, 744], [930, 740], [962, 740], [962, 0], [W, 0], [W, H], [0, H],
  ]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><filter id="f"><feGaussianBlur stdDeviation="1.1"/></filter>` +
    `<polygon points="${roof.map((p) => p.join(",")).join(" ")}" fill="#fff" filter="url(#f)"/></svg>`
  const mask = await sharp(Buffer.from(svg)).extractChannel(0).raw().toBuffer()
  const fr = Buffer.from(out)
  for (let i = 0; i < N; i++) fr[i * 4 + 3] = Math.round((fr[i * 4 + 3] * mask[i]) / 255)
  await sharp(fr, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 86, alphaQuality: 90, effort: 6 }).toFile(path.join(OUT, "front.webp"))

  // 6. The menu card's miniatures
  const thumbs = { gate: [118, 380, 120, 86], cafe: [120, 490, 118, 84], lisel: [121, 596, 118, 86] }
  for (const [name, [x, y, w, h]] of Object.entries(thumbs)) {
    await sharp(REF).extract({ left: x, top: y, width: w, height: h }).resize(240, 176, { kernel: "lanczos3" }).webp({ quality: 88 }).toFile(path.join(OUT, `thumb-${name}.webp`))
  }
  console.log("done", W, H)
})()
