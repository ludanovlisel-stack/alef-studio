// Picture layers for the «Jaffa world», made from the approved backgrounds (design-system/jaffa-world/backgrounds,
// clean pictures without any words or buttons: the site draws its own, as real elements).
// Usage (from the project folder):
//   node scripts/jaffa-world-layers.cjs design-system/jaffa-world public/world
const path = require("path")
const sharp = require("sharp")
const [, , SRC, OUT] = process.argv

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

/** Point in polygon */
function inside(poly, x, y) {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}

/** A mask (1 = fill) from a polygon, grown by `grow` px */
function polyMask(W, H, poly, grow = 0) {
  const m = new Uint8Array(W * H)
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1])
  const x0 = Math.max(0, Math.min(...xs) - grow), x1 = Math.min(W - 1, Math.max(...xs) + grow)
  const y0 = Math.max(0, Math.min(...ys) - grow), y1 = Math.min(H - 1, Math.max(...ys) + grow)
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inside(poly, x, y)) m[y * W + x] = 1
  for (let g = 0; g < grow; g++) {
    const n = m.slice()
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x
      if (!m[i] && (m[i - 1] || m[i + 1] || m[i - W] || m[i + W])) n[i] = 1
    }
    m.set(n)
  }
  return m
}

/** Fills the masked pixels smoothly from their border (coarse-to-fine harmonic fill), then adds a little grain */
function fill(px, W, H, mask, seed = 1, stones = null) {
  let s = seed
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  // bounding box
  let x0 = W, y0 = H, x1 = 0, y1 = 0
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (mask[y * W + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  x0 = Math.max(1, x0 - 2); y0 = Math.max(1, y0 - 2); x1 = Math.min(W - 2, x1 + 2); y1 = Math.min(H - 2, y1 + 2)
  // start from a row-wise interpolation, then relax
  for (let y = y0; y <= y1; y++) {
    let x = x0
    while (x <= x1) {
      if (!mask[y * W + x]) { x++; continue }
      let a = x; while (x <= x1 && mask[y * W + x]) x++
      const L = (y * W + a - 1) * 3, R = (y * W + Math.min(x, W - 1)) * 3
      for (let k = a; k < x; k++) { const t = (k - a + 1) / (x - a + 1); for (let c = 0; c < 3; c++) px[(y * W + k) * 3 + c] = px[L + c] * (1 - t) + px[R + c] * t }
    }
  }
  for (let it = 0; it < 900; it++) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * W + x
      if (!mask[i]) continue
      for (let c = 0; c < 3; c++) px[i * 3 + c] = (px[(i - 1) * 3 + c] + px[(i + 1) * 3 + c] + px[(i - W) * 3 + c] + px[(i + W) * 3 + c]) / 4
    }
  }
  // a wall of limestone blocks drawn into the fill (rows ~31 px, joints staggered), so the gap reads as wall
  if (stones) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * W + x
    if (!mask[i] || x < stones.x0 || y > stones.y1) continue
    const ry = y - stones.oy, row = Math.floor(ry / 31), vx = x - stones.ox + (row % 2) * 31 + 500, col = Math.floor(vx / 62)
    const h = Math.sin(row * 12.9898 + col * 78.233) * 43758.5453, tone = 1 + ((h - Math.floor(h)) - 0.5) * 0.16
    const mortar = ((ry % 31) + 31) % 31 < 2 || vx % 62 < 2 ? 0.9 : 1
    for (let c = 0; c < 3; c++) px[i * 3 + c] = clamp(px[i * 3 + c] * tone * mortar, 0, 255)
  }
  for (let i = 0; i < W * H; i++) if (mask[i]) { const n = (rnd() - 0.5) * 10; for (let c = 0; c < 3; c++) px[i * 3 + c] = clamp(px[i * 3 + c] + n, 0, 255) }
}

async function raw(file) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  return { px: Float32Array.from(data), W: info.width, H: info.height }
}
const toBuf = (px) => Buffer.from(Uint8ClampedArray.from(px))

/** Little Ember's still (shown until the 3D model is ready), cut from the first mock-up: the only picture with her painted */
async function foxStill() {
  const { px, W, H } = await raw(path.join(SRC, "island-reference.webp"))
  const orig = px.slice()
  // 1. The painted fox: kept as her still (shown until the 3D model is ready), removed from the scene
  const FOX = [[1235,318],[1270,346],[1313,311],[1333,341],[1340,383],[1336,417],[1346,450],[1350,503],[1340,523],[1346,563],[1340,583],[1334,598],[1258,600],[1260,625],[1150,630],[1124,585],[1130,541],[1182,530],[1190,515],[1200,462],[1220,421],[1236,382]]
  const foxM = polyMask(W, H, FOX, 4)
  const BOX = { x: 1100, y: 286, w: 280, h: 352 }
  {
    const soft = await sharp(Buffer.from(foxM.map((v) => v * 255)), { raw: { width: W, height: H, channels: 1 } }).blur(1.2).extractChannel(0).raw().toBuffer()
    const rgba = Buffer.alloc(BOX.w * BOX.h * 4)
    for (let y = 0; y < BOX.h; y++) for (let x = 0; x < BOX.w; x++) {
      const i = (BOX.y + y) * W + BOX.x + x, o = (y * BOX.w + x) * 4
      rgba[o] = orig[i * 3]; rgba[o + 1] = orig[i * 3 + 1]; rgba[o + 2] = orig[i * 3 + 2]; rgba[o + 3] = soft[i]
    }
    await sharp(rgba, { raw: { width: BOX.w, height: BOX.h, channels: 4 } }).webp({ quality: 88, alphaQuality: 90 }).toFile(path.join(OUT, "fox-still.webp"))
  }
}

/** The island at blue hour, cut out of its sky and sea */
/**
 * The archipelago (the approved overview): its painted interface and the names over the islands go; the site puts
 * there its own glass and real names. Little Ember stays as she is painted, on the lookout.
 */
async function archipelago() {
  const { px, W, H } = await raw(path.join(SRC, "archipelago-reference.webp"))
  const orig = px.slice()
  const out = new Float32Array(px)

  // what goes: the glass panel, the top bar, the names over the islands with their thin lines
  const gone = new Uint8Array(W * H)
  const rect = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) gone[y * W + x] = 1 }
  // the glass panel, along its own edge (the leaves under it stay as painted)
  const PANE = [[24, 94], [340, 94], [340, 574], [333, 588], [318, 594], [60, 607], [36, 603], [24, 590]]
  const pane = polyMask(W, H, PANE, 2)
  for (let i = 0; i < W * H; i++) if (pane[i]) gone[i] = 1
  rect(30, 6, 1645, 60)           // the top bar
  const LABELS = [
    [478, 142, 714, 180, 593, 226], [876, 64, 1038, 100, 952, 138], [1330, 80, 1532, 116, 1425, 152], [1171, 235, 1342, 272, 1247, 308],
    [846, 266, 976, 302, 908, 334], [401, 379, 562, 416, 467, 448], [1041, 430, 1192, 467, 1097, 508], [1403, 406, 1540, 442, 1463, 472],
  ]
  for (const [x0, y0, x1, y1, lx, ly] of LABELS) { rect(x0, y0, x1, y1); rect(lx - 3, y1, lx + 3, ly) }

  const smooth = new Uint8Array(W * H)
  for (let i = 0; i < W * H; i++) smooth[i] = gone[i] === 1 ? 1 : 0
  fill(px, W, H, smooth, 7)
  // The pane: the fill would take the green of the leaves around it. The sea's own tone instead, row by row, from the
  // open water just right of the pane (blending into the fill only along the pane's edges)
  {
    const tone = []
    let last = [20, 60, 100]
    for (let y = 0; y < 620; y++) {
      let n = 0; const m = [0, 0, 0]
      for (let x = 342; x < 372; x++) {
        const i = (y * W + x) * 3, r = orig[i], g = orig[i + 1], b = orig[i + 2]
        if (b > r + 40 && b > g + 10 && b < 190) { m[0] += r; m[1] += g; m[2] += b; n++ }
      }
      if (n > 6) last = m.map((v) => v / n)
      tone.push(last)
    }
    const sm = tone.map((_, y) => [0, 1, 2].map((c) => { let t = 0, k = 0; for (let d = -20; d <= 20; d++) { const v = tone[Math.min(619, Math.max(0, y + d))]; t += v[c]; k++ } return t / k }))
    for (let y = 94; y < 612; y++) for (let x = 24; x <= 342; x++) {
      const i = y * W + x
      if (!pane[i]) continue
      const w = Math.min(1, (x - 23) / 22, (343 - x) / 22, (y - 93) / 22)
      for (let c = 0; c < 3; c++) px[i * 3 + c] = px[i * 3 + c] * (1 - w) + sm[y][c] * w
    }
  }
  // Where the painted pane was, the smooth fill reads as a blur once the real pane fades (on the way to an island):
  // the ripples of the sea next to it are laid over it (their fine detail only, the tone stays the fill's)
  {
    const SX = 342, SY = 64, SW = 84, SH = 150
    const { data: sb } = await sharp(path.join(SRC, "archipelago-reference.webp")).removeAlpha().extract({ left: SX, top: SY, width: SW, height: SH }).blur(5).raw().toBuffer({ resolveWithObject: true })
    const hf = new Float32Array(SW * SH * 3)
    for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) for (let c = 0; c < 3; c++) {
      const k = (y * SW + x) * 3 + c
      hf[k] = orig[((SY + y) * W + SX + x) * 3 + c] - sb[k]
    }
    // mirrored tiles, so no seam shows
    const at = (v, n) => { const m = v % (2 * n); return m < n ? m : 2 * n - 1 - m }
    for (const R of [[24, 94, 340, 612], [30, 6, 1645, 60]]) {
    const F = 14
    for (let y = R[1]; y <= R[3]; y++) for (let x = R[0]; x <= R[2]; x++) {
      if (R[0] === 24 && !pane[y * W + x]) continue
      const d = Math.min(x - R[0], R[2] - x, y - R[1], R[0] === 24 ? 99 : R[3] - y)
      const w = Math.min(1, (d + 1) / F)
      const tx = at(x - R[0] + 37, SW), ty = at(y - R[1] + 11, SH)
      for (let c = 0; c < 3; c++) px[(y * W + x) * 3 + c] = clamp(px[(y * W + x) * 3 + c] + hf[(ty * SW + tx) * 3 + c] * w, 0, 255)
    }
    }
  }
  // soft seams
  const a = await sharp(Buffer.from(gone.map((v) => (v ? 255 : 0))), { raw: { width: W, height: H, channels: 1 } }).blur(2.2).extractChannel(0).raw().toBuffer()
  for (let i = 0; i < W * H; i++) { const t = a[i] / 255; if (t) for (let c = 0; c < 3; c++) out[i * 3 + c] = orig[i * 3 + c] * (1 - t) + px[i * 3 + c] * t }
  await sharp(toBuf(out), { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 90, smartSubsample: true }).toFile(path.join(OUT, "archipelago.webp"))
  // a lossless copy, for the upscaler (scripts: realesrgan, then «upscaled»)
  if (process.argv[5]) await sharp(toBuf(out), { raw: { width: W, height: H, channels: 3 } }).png().toFile(process.argv[5])

  // where the sea is, for its moving light (white with the sea in the alpha channel)
  const sea = Buffer.alloc(W * H)
  for (let i = 0; i < W * H; i++) { const r = out[i * 3], g = out[i * 3 + 1], b = out[i * 3 + 2]; if (b > r + 40 && b > g + 8 && b < 200) sea[i] = 255 }
  const sb = await sharp(sea, { raw: { width: W, height: H, channels: 1 } }).blur(2).extractChannel(0).raw().toBuffer()
  const sm = Buffer.alloc(W * H * 4, 255)
  for (let i = 0; i < W * H; i++) sm[i * 4 + 3] = sb[i]
  await sharp(sm, { raw: { width: W, height: H, channels: 4 } }).resize(836, 471).png({ palette: true }).toFile(path.join(OUT, "archipelago-sea.png"))
}

/** The main island */
const island = () => cutIsle("01-home-island", "island", {
  boat: [1576, 466, 1624, 514],
  // a pale streak of cloud over the sea, right of the olive tree (the sailboat below it stays)
  sky: (x, y) => x >= 1540 && y < 448,
  pool: [[70, 600], [700, 590], [760, 640], [1120, 690], [1130, 790], [520, 800], [120, 780]],
})

/** The bookshop island: the shop with its walls open */
const bookshopIsle = () => cutIsle("11-courses-isle", "isle-bookshop", {
  boat: [0, 0, 0, 0],
  // the pink clouds over the sea, left of the shop
  // and the pink sky, sea and sailboat right of the olive trunk (the site's own sea is behind)
  sky: (x, y) => (x < 500 && y < 540) || (x < 560 && y < 470) || (x > 1650 && y < 420) || (x > 1578 && y > 330 && y < 530),
  pool: [[150, 690], [560, 680], [680, 700], [760, 760], [700, 800], [300, 800], [160, 760]],
})

/** An island cut out of its sky and sea (the site draws its own, behind the glass); its pool gets a light mask */
async function cutIsle(src, out, { boat, sky: forceSky, pool }) {
  const { px, W, H } = await raw(path.join(SRC, "backgrounds", src + ".webp"))
  const orig = px.slice()

  // Sky and sea go (the site draws its own, behind the glass); the island stays
  const lum = (i) => 0.3 * px[i * 3] + 0.59 * px[i * 3 + 1] + 0.11 * px[i * 3 + 2]
  const skyish = (i) => { const r = px[i * 3], g = px[i * 3 + 1], b = px[i * 3 + 2]; return b > r + 6 && b >= g - 3 }
  const sky = new Uint8Array(W * H)
  const BOAT = boat
  const inBoat = (x, y) => x >= BOAT[0] && x <= BOAT[2] && y >= BOAT[1] && y <= BOAT[3]
  const q = []
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x
    if (forceSky(x, y) || ((x === 0 || y === 0 || x === W - 1 || y === H - 1) && skyish(i))) { sky[i] = 1; q.push(i) }
  }
  while (q.length) {
    const i = q.pop(), x = i % W, y = (i / W) | 0
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) {
      if (j < 0 || sky[j]) continue
      const d = Math.abs(px[j * 3] - px[i * 3]) + Math.abs(px[j * 3 + 1] - px[i * 3 + 1]) + Math.abs(px[j * 3 + 2] - px[i * 3 + 2])
      const jx = j % W, jy = (j / W) | 0
      if (inBoat(jx, jy) && (lum(j) > 150 || lum(j) < 70)) continue
      if (skyish(j) && d <= 14) { sky[j] = 1; q.push(j) }
    }
  }
  // tiny specks left in the sky and the sea go too (the boat stays)
  {
    const seen = new Uint8Array(W * H)
    for (let s = 0; s < W * H; s++) {
      if (sky[s] || seen[s]) continue
      const comp = [s]; seen[s] = 1
      for (let k = 0; k < comp.length; k++) {
        const i = comp[k], x = i % W, y = (i / W) | 0
        for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) if (j >= 0 && !sky[j] && !seen[j]) { seen[j] = 1; comp.push(j) }
      }
      if (comp.length < 300) for (const i of comp) sky[i] = 1
    }
  }
  // soft edges: how far a border pixel is from the sky colour around it
  const skyRGB = []
  {
    const wch = Buffer.from(sky.map((v) => v * 255))
    const wb = await sharp(wch, { raw: { width: W, height: H, channels: 1 } }).blur(7).extractChannel(0).raw().toBuffer()
    const pre = Buffer.alloc(W * H * 3)
    for (let i = 0; i < W * H; i++) for (let c = 0; c < 3; c++) pre[i * 3 + c] = sky[i] ? orig[i * 3 + c] : 0
    const pb = await sharp(pre, { raw: { width: W, height: H, channels: 3 } }).blur(7).raw().toBuffer()
    for (let i = 0; i < W * H; i++) { const w = Math.max(wb[i], 1) / 255; skyRGB.push([pb[i * 3] / w, pb[i * 3 + 1] / w, pb[i * 3 + 2] / w]) }
  }
  const alpha = new Uint8Array(W * H)
  for (let i = 0; i < W * H; i++) {
    if (sky[i]) continue
    const x = i % W, y = (i / W) | 0
    let edge = false
    for (let dy = -3; dy <= 3 && !edge; dy++) for (let dx = -3; dx <= 3; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H && sky[yy * W + xx]) { edge = true; break } }
    if (!edge) { alpha[i] = 255; continue }
    const S = skyRGB[i], d = Math.hypot(px[i * 3] - S[0], px[i * 3 + 1] - S[1], px[i * 3 + 2] - S[2])
    const a = clamp((d - 8) / 34, 0, 1)
    alpha[i] = Math.round(a * 255)
    if (a > 0.05 && a < 1) for (let c = 0; c < 3; c++) px[i * 3 + c] = clamp((px[i * 3 + c] - (1 - a) * S[c]) / a, 0, 255)
  }
  const aBlur = await sharp(Buffer.from(alpha), { raw: { width: W, height: H, channels: 1 } }).blur(0.6).extractChannel(0).raw().toBuffer()
  const rgba = Buffer.alloc(W * H * 4)
  for (let i = 0; i < W * H; i++) { rgba[i * 4] = px[i * 3]; rgba[i * 4 + 1] = px[i * 3 + 1]; rgba[i * 4 + 2] = px[i * 3 + 2]; rgba[i * 4 + 3] = aBlur[i] }
  await sharp(rgba, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 92, alphaQuality: 95, smartSubsample: true }).toFile(path.join(OUT, out + ".webp"))

  // 5. The water of the pool, for its moving light (a mask)
  const pm = polyMask(W, H, pool)
  const water = Buffer.alloc(W * H)
  for (let i = 0; i < W * H; i++) if (pm[i] && alpha[i] > 200) { const r = orig[i * 3], g = orig[i * 3 + 1], b = orig[i * 3 + 2]; if (b > r + 18 && g > r + 4) water[i] = 255 }
  // (white, with the water in the alpha channel: CSS masks read alpha)
  const wb = await sharp(water, { raw: { width: W, height: H, channels: 1 } }).blur(1.5).extractChannel(0).raw().toBuffer()
  const wm = Buffer.alloc(W * H * 4, 255)
  for (let i = 0; i < W * H; i++) wm[i * 4 + 3] = wb[i]
  await sharp(wm, { raw: { width: W, height: H, channels: 4 } }).resize(836, 471).png({ palette: true }).toFile(path.join(OUT, out === "island" ? "water-mask.png" : out + "-water.png"))

  // colours of the sky (left edge, outside the glass) for the backdrop
  const rows = []
  for (let y = 0; y < 560; y += 40) { let r = 0, g = 0, b = 0, n = 0; for (let x = 4; x < 60; x++) { const i = y * W + x; r += orig[i * 3]; g += orig[i * 3 + 1]; b += orig[i * 3 + 2]; n++ } rows.push([y, Math.round(r / n), Math.round(g / n), Math.round(b / n)]) }
  console.log("sky rows", JSON.stringify(rows))
  for (const [x, y] of [[1630, 525], [1630, 560], [1640, 600], [40, 900], [800, 930], [1600, 920]]) { const i = y * W + x; console.log("at", x, y, orig[i * 3] | 0, orig[i * 3 + 1] | 0, orig[i * 3 + 2] | 0) }
}

/** The rooms: the backgrounds as they are (the glass panels are real elements over them) */
const ROOMS = {
  "02-courses-bookshop": "bookshop", "03-platform-library": "library", "04-how-lessons-work": "lessons",
  "05-teacher-study": "teacher", "06-prices-reception": "reception", "07-faq-lounge": "lounge",
  "08-login-study": "study", "09-trial-booking": "booking", "10-demo-cafe": "cafe",
}
async function rooms() {
  for (const [src, name] of Object.entries(ROOMS)) {
    await sharp(path.join(SRC, "backgrounds", src + ".webp")).webp({ quality: 84, smartSubsample: true }).toFile(path.join(OUT, name + ".webp"))
  }
}

/**
 * Twice as sharp, for screens with fine pixels: the pictures enlarged 4× by Real-ESRGAN (realesrgan-x4plus, run
 * locally), brought down to 2× (3344 × 1882). Served as name@2x.webp next to the usual ones.
 * Usage: node scripts/jaffa-world-layers.cjs <src> <out> upscaled <folder with the 4× PNGs>
 */
async function upscaled(dir) {
  const names = { "00-archipelago": "archipelago", ...ROOMS }
  for (const [src, name] of Object.entries(names)) {
    const file = path.join(dir, src + ".png")
    if (!require("fs").existsSync(file)) { console.log("missing", src); continue }
    await sharp(file).resize(3344, 1882, { fit: "fill", kernel: "lanczos3" }).webp({ quality: 80, smartSubsample: true }).toFile(path.join(OUT, name + "@2x.webp"))
  }
}

;(async () => {
  if (process.argv[4] === "upscaled") { await upscaled(process.argv[5]); console.log("done"); return }
  if (process.argv[4] === "archipelago") { await archipelago(); console.log("done"); return }
  if (process.argv[4] === "rooms") { await rooms(); console.log("done"); return }
  await foxStill()
  await island()
  await bookshopIsle()
  await rooms()
  console.log("done")
})()
