// Clean picture layers for the «Jaffa world» prototype, cut from the approved mock-ups.
// Usage (from the project folder):
//   node scripts/jaffa-world-layers.cjs design-system/jaffa-world public/world
// Every word and button of the mock-ups is removed: the site draws its own, as real elements.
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

async function island() {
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
  fill(px, W, H, foxM, 7, { x0: 1186, y1: 594, ox: 1186, oy: 262 })
  // where the tail was: the green door leaf continues down (cloned from just above)
  for (let y = 520; y < 640; y++) for (let x = 1112; x < 1272; x++) {
    const i = y * W + x
    if (!foxM[i]) continue
    let src = -1
    if (y < 600 && x < 1188) src = (y - 72) * W + x
    if (src < 0) continue
    for (let c = 0; c < 3; c++) px[i * 3 + c] = orig[src * 3 + c]
  }

  // 2. The painted «free trial» plate on the rocks: the real button stands there
  // (rock cloned from both sides of it, so the base still reads as rock where the button is narrower)
  {
    const X0 = 516, X1 = 1124, Y0 = 748, Y1 = 856, MID = 820, SH = 300, F = 12
    const sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const i = y * W + x
      const left = orig.slice((y * W + x - SH) * 3, (y * W + x - SH) * 3 + 3), right = orig.slice((y * W + x + SH) * 3, (y * W + x + SH) * 3 + 3)
      const m = sm((x - (MID - 10)) / 20)
      const wEdge = Math.min(sm((x - X0) / F), sm((X1 - x) / F), sm((y - Y0) / 8), sm((Y1 - y) / 8))
      for (let c = 0; c < 3; c++) { const cl = left[c] * (1 - m) + right[c] * m; px[i * 3 + c] = orig[i * 3 + c] * (1 - wEdge) + cl * wEdge }
    }
  }

  // 4. Sky, sea and the painted glass go; the island stays
  const lum = (i) => 0.3 * px[i * 3] + 0.59 * px[i * 3 + 1] + 0.11 * px[i * 3 + 2]
  const skyish = (i) => { const r = px[i * 3], g = px[i * 3 + 1], b = px[i * 3 + 2]; return b > r + 6 && b >= g - 3 }
  const sky = new Uint8Array(W * H)
  const force = (x, y) => y < 126 || (x < 582 && y < 556) || (x < 705 && y < 300) || (x >= 1484 && x <= 1498 && y >= 430 && y < 560 && !(px[(y * W + x) * 3 + 1] > px[(y * W + x) * 3 + 2] + 4))
  const BOAT = [1576, 466, 1624, 514]
  const inBoat = (x, y) => x >= BOAT[0] && x <= BOAT[2] && y >= BOAT[1] && y <= BOAT[3]
  const strip = (x, y) => (x >= 1466 && x <= 1504 && y < 580) || (x >= 1605 && y >= 400 && y < 600 && !inBoat(x, y)) || (x >= 134 && x <= 160 && y >= 540 && y < 600) || (x >= 1484 && x <= 1498 && y >= 430 && y < 560 && !(px[(y * W + x) * 3 + 1] > px[(y * W + x) * 3 + 2] + 4)) || (x >= 1556 && x <= 1640 && y >= 422 && y < 464)
  const treeish = (i) => { const r = px[i * 3], g = px[i * 3 + 1], b = px[i * 3 + 2], x = i % W; if (x < 200) return r > b + 4; return g > b + 4 || r > b + 14 || lum(i) < 70 }
  const q = []
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x
    if (force(x, y) || (strip(x, y) && !treeish(i))) { sky[i] = 1; q.push(i) }
    else if ((x === 0 || y === 0 || x === W - 1 || y === H - 1) && skyish(i)) { sky[i] = 1; q.push(i) }
  }
  while (q.length) {
    const i = q.pop(), x = i % W, y = (i / W) | 0
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) {
      if (j < 0 || sky[j]) continue
      const d = Math.abs(px[j * 3] - px[i * 3]) + Math.abs(px[j * 3 + 1] - px[i * 3 + 1]) + Math.abs(px[j * 3 + 2] - px[i * 3 + 2])
      const jx = j % W, jy = (j / W) | 0
      if (inBoat(jx, jy) && (lum(j) > 150 || lum(j) < 70)) continue
      if ((skyish(j) && d <= 14) || (strip(j % W, (j / W) | 0) && !treeish(j))) { sky[j] = 1; q.push(j) }
    }
  }
  // tiny leftovers of the glass edge go too (the boat stays)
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
  await sharp(rgba, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 92, alphaQuality: 95, smartSubsample: true }).toFile(path.join(OUT, "island.webp"))

  // 5. The water of the pool, for its moving light (a mask)
  const POOL = [[70, 600], [700, 590], [760, 640], [1120, 690], [1130, 790], [520, 800], [120, 780]]
  const pm = polyMask(W, H, POOL)
  const water = Buffer.alloc(W * H)
  for (let i = 0; i < W * H; i++) if (pm[i] && alpha[i] > 200) { const r = orig[i * 3], g = orig[i * 3 + 1], b = orig[i * 3 + 2]; if (b > r + 18 && g > r + 4) water[i] = 255 }
  // (white, with the water in the alpha channel: CSS masks read alpha)
  const wb = await sharp(water, { raw: { width: W, height: H, channels: 1 } }).blur(1.5).extractChannel(0).raw().toBuffer()
  const wm = Buffer.alloc(W * H * 4, 255)
  for (let i = 0; i < W * H; i++) wm[i * 4 + 3] = wb[i]
  await sharp(wm, { raw: { width: W, height: H, channels: 4 } }).resize(836, 471).png({ palette: true }).toFile(path.join(OUT, "water-mask.png"))

  // colours of the sky (left edge, outside the glass) for the backdrop
  const rows = []
  for (let y = 0; y < 560; y += 40) { let r = 0, g = 0, b = 0, n = 0; for (let x = 4; x < 60; x++) { const i = y * W + x; r += orig[i * 3]; g += orig[i * 3 + 1]; b += orig[i * 3 + 2]; n++ } rows.push([y, Math.round(r / n), Math.round(g / n), Math.round(b / n)]) }
  console.log("sky rows", JSON.stringify(rows))
  for (const [x, y] of [[1630, 525], [1630, 560], [1640, 600], [40, 900], [800, 930], [1600, 920]]) { const i = y * W + x; console.log("at", x, y, orig[i * 3] | 0, orig[i * 3 + 1] | 0, orig[i * 3 + 2] | 0) }
  return { BOX }
}

async function bookshop() {
  const { px: all, W: CW, H: CH } = await raw(path.join(SRC, "locations-reference.webp"))
  const X = 836, W = CW - X, H = 470
  const px = new Float32Array(W * H * 3)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) px[(y * W + x) * 3 + c] = all[(y * CW + x + X) * 3 + c]
  // the painted glass card and its words, and «На остров»
  fill(px, W, H, polyMask(W, H, [[124, 72], [214, 64], [364, 92], [366, 360], [214, 368], [120, 360]], 3), 3)
  fill(px, W, H, polyMask(W, H, [[100, 420], [232, 420], [232, 454], [100, 454]], 2), 5)
  await sharp(toBuf(px), { raw: { width: W, height: H, channels: 3 } })
    .resize(W * 2, H * 2, { kernel: "lanczos3" }).webp({ quality: 90 }).toFile(path.join(OUT, "bookshop.webp"))
}

async function cafe() {
  const { px: all, W: CW, H: CH } = await raw(path.join(SRC, "locations-reference.webp"))
  const Y = 471, W = 836, H = CH - Y
  const px = new Float32Array(W * H * 3)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) px[(y * W + x) * 3 + c] = all[((y + Y) * CW + x) * 3 + c]
  // the painted glass card «Закажите кофе» over the sea: sky, horizon and sea are filled in row by row
  fill(px, W, H, polyMask(W, H, [[497, 37], [800, 27], [810, 306], [497, 292]], 5), 9)
  await sharp(toBuf(px), { raw: { width: W, height: H, channels: 3 } })
    .resize(W * 2, H * 2, { kernel: "lanczos3" }).webp({ quality: 90 }).toFile(path.join(OUT, "cafe.webp"))
}

async function reception() {
  const { px: all, W: CW, H: CH } = await raw(path.join(SRC, "locations-reference.webp"))
  const X = 836, Y = 471, W = CW - X, H = CH - Y
  const px = new Float32Array(W * H * 3)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) px[(y * W + x) * 3 + c] = all[((y + Y) * CW + x + X) * 3 + c]
  // the painted card «Знакомство с преподавателем» between the window and the bookshelves
  fill(px, W, H, polyMask(W, H, [[383, 74], [700, 57], [706, 306], [385, 302]], 5), 11)
  await sharp(toBuf(px), { raw: { width: W, height: H, channels: 3 } })
    .resize(W * 2, H * 2, { kernel: "lanczos3" }).webp({ quality: 90 }).toFile(path.join(OUT, "reception.webp"))
}

;(async () => {
  const r = await island()
  await bookshop()
  await cafe()
  await reception()
  console.log("done", JSON.stringify(r))
})()
