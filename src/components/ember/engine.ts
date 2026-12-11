/**
 * Little Ember's 3D stage, in plain three.js (no React per frame): loading, camera, light, the books,
 * the animation controller with its states, the head that follows the pointer, and the performance guard.
 * Loaded on demand (dynamic import), so the home page never waits for three.js.
 */
import * as THREE from "three"
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js"
import {
  EMBER_CLIPS, EMBER_FPS, EMBER_GROUND, EMBER_SLEEP, EMBER_WAKE, EMBER_MODEL_URL, EMBER_SLEEP_LOOP, EMBER_TIMING, emberSettings,
  type EmberClipName, type EmberSettings, type EmberState,
} from "./config"

// ---------- Loading (one parsed copy per page, shared by every stage) ----------

type Loaded = { gltf: GLTF; bytes: number; ms: number }
const loaded = new Map<string, Promise<Loaded>>()

/** Loads a GLB once per page (later stages reuse the parsed copy) */
export function loadGlb(url: string) {
  let p = loaded.get(url)
  if (!p) {
    const t0 = performance.now()
    p = (async () => {
      const res = await fetch(url)
      if (!res.ok) throw new Error(`model ${res.status}`)
      const buf = await res.arrayBuffer()
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
      const gltf = await loader.parseAsync(buf, "")
      return { gltf, bytes: buf.byteLength, ms: performance.now() - t0 }
    })()
    p.catch(() => loaded.delete(url))
    loaded.set(url, p)
  }
  return p
}

export const loadEmberModel = (url = EMBER_MODEL_URL) => loadGlb(url)

// ---------- Small helpers ----------

const deg = THREE.MathUtils.degToRad
const damp = (a: number, b: number, rate: number, dt: number) => THREE.MathUtils.lerp(a, b, 1 - Math.exp(-rate * dt))

/**
 * The top cover of the stack: casts rays straight down over the stack and keeps the hits within a hair of the
 * highest one. Gives its centre and size in the stack's own units (before it is turned or scaled).
 */
function measureTop(stack: THREE.Object3D) {
  stack.updateMatrixWorld(true)
  const b = new THREE.Box3().setFromObject(stack)
  const ray = new THREE.Raycaster()
  const down = new THREE.Vector3(0, -1, 0)
  const hits: THREE.Vector3[] = []
  const n = 41
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x = b.min.x + ((i + 0.5) / n) * (b.max.x - b.min.x)
      const z = b.min.z + ((j + 0.5) / n) * (b.max.z - b.min.z)
      ray.set(new THREE.Vector3(x, b.max.y + 1, z), down)
      const h = ray.intersectObject(stack, true)[0]
      if (h) hits.push(h.point)
    }
  }
  const maxY = Math.max(...hits.map((p) => p.y))
  const topHits = hits.filter((p) => p.y > maxY - (b.max.y - b.min.y) * 0.04)
  const tb = new THREE.Box3().setFromPoints(topHits)
  const ys = topHits.map((p) => p.y).sort((a, c) => a - c)
  const y = ys[Math.floor(ys.length / 2)] // the cover's surface (the median, so a raised band does not count)
  return { centre: new THREE.Vector3((tb.min.x + tb.max.x) / 2, y, (tb.min.z + tb.max.z) / 2), w: tb.max.x - tb.min.x, d: tb.max.z - tb.min.z }
}

function radialTexture(inner: string, outer: string, mid?: [number, string]) {
  const c = document.createElement("canvas")
  c.width = c.height = 128
  const g = c.getContext("2d")!
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grd.addColorStop(0, inner)
  if (mid) grd.addColorStop(mid[0], mid[1])
  grd.addColorStop(1, outer)
  g.fillStyle = grd
  g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// ---------- The stage ----------

export interface EmberStageOptions {
  canvas: HTMLCanvasElement
  phone?: boolean
  /** Called when 3D cannot go on (context lost, too slow): the page shows the 2D fox again */
  onFail?: (reason: string) => void
  onState?: (s: EmberState) => void
  /** Test stand: keep rendering every frame and expose everything */
  debug?: boolean
  /** Test stand: another model file to compare with */
  modelUrl?: string
  /** This stage's own settings (camera, light, books, behaviour); by default the approved home-page ones */
  settings?: EmberSettings
}

export interface EmberStats {
  state: EmberState
  clip: string
  clipTime: number
  clipDuration: number
  fps: number
  triangles: number
  bytes: number
  loadMs: number
  dpr: number
}

export class EmberStage {
  readonly renderer: THREE.WebGLRenderer
  readonly scene = new THREE.Scene()
  readonly camera: THREE.PerspectiveCamera
  readonly lights: Record<"hemi" | "key" | "rim" | "glow" | "emerald" | "lantern", THREE.Light>
  state: EmberState = "loading"
  lookEnabled = true
  speed = 1
  paused = false

  private opts: EmberStageOptions
  private model?: THREE.Object3D
  private pivot = new THREE.Group()
  private mixer?: THREE.AnimationMixer
  private actions = new Map<EmberClipName, THREE.AnimationAction>()
  private current?: THREE.AnimationAction
  private currentName: EmberClipName | "" = ""
  private bones: Record<string, THREE.Bone> = {}
  private clock = new THREE.Clock(false)
  private visible = true
  private running = false
  private lastInteraction = 0
  private lastCurious = -99
  private lastTwitch = -99
  private twitchT = -1
  private pointer = new THREE.Vector2(0, 0)
  private pointerActive = false
  private yaw = 0
  private pitch = 0
  private lookWeight = 0
  private fpsFrames = 0
  private fpsT = 0
  private fps = 60
  private slowSeconds = 0
  private stats = { bytes: 0, loadMs: 0, triangles: 0 }
  private center = new THREE.Vector3()
  private disposed = false
  private envTex?: THREE.Texture
  private extra: THREE.Object3D[] = []
  private io?: IntersectionObserver
  private headPos = new THREE.Vector3()

  /** This stage's own settings: stage (camera, light), books, turn, head follow, behaviour */
  private S: EmberSettings["stage"]
  private B: EmberSettings["books"]
  private T: EmberSettings["turn"]
  private L: EmberSettings["look"]
  private Bh: EmberSettings["behaviour"]

  constructor(opts: EmberStageOptions) {
    this.opts = opts
    const set = opts.settings ?? emberSettings()
    this.S = set.stage
    this.B = set.books
    this.T = set.turn
    this.L = set.look
    this.Bh = set.behaviour
    this.L.maxYaw *= this.Bh.lookScale
    this.L.maxPitch *= this.Bh.lookScale
    const r = new THREE.WebGLRenderer({ canvas: opts.canvas, alpha: true, antialias: true, powerPreference: "default" })
    r.setClearColor(0x000000, 0)
    r.outputColorSpace = THREE.SRGBColorSpace
    // AgX rolls off bright saturated colours softly (the orange fur stops glowing); Neutral keeps them as painted
    const tm = this.S.toneMapping
    r.toneMapping = tm === "agx" ? THREE.AgXToneMapping : tm === "aces" ? THREE.ACESFilmicToneMapping : THREE.NeutralToneMapping
    r.toneMappingExposure = this.S.exposure
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.phone ? this.S.dprPhone : this.S.dprDesktop))
    this.renderer = r
    this.camera = new THREE.PerspectiveCamera(this.S.fov, 1, 0.05, 100)

    const pm = new THREE.PMREMGenerator(r)
    this.envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture
    pm.dispose()
    this.scene.environment = this.envTex
    this.scene.environmentIntensity = this.S.envIntensity

    const S = this.S
    const hemi = new THREE.HemisphereLight(S.hemi.sky, S.hemi.ground, S.hemi.intensity)
    const key = new THREE.DirectionalLight(S.key.color, S.key.intensity)
    const rim = new THREE.DirectionalLight(S.rim.color, S.rim.intensity)
    const glow = new THREE.DirectionalLight(S.glow.color, S.glow.intensity)
    const emerald = new THREE.DirectionalLight(S.emerald.color, S.emerald.intensity)
    const lantern = new THREE.PointLight(S.lantern.color, S.lantern.intensity, 0, 2)
    this.lights = { hemi, key, rim, glow, emerald, lantern }
    this.scene.add(hemi, key, rim, glow, emerald, lantern, this.pivot)

    opts.canvas.addEventListener("webglcontextlost", this.onContextLost, false)
    document.addEventListener("visibilitychange", this.onVisibility)
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.updateRunning() })
    this.io.observe(opts.canvas)
  }

  /** Loads (or reuses) the model, builds the scene and starts asleep */
  async init() {
    // Both models at once; the page keeps the 2D fox until the whole scene is ready
    const [{ gltf, bytes, ms }, booksFile] = await Promise.all([loadEmberModel(this.opts.modelUrl), this.B.show ? loadGlb(this.B.url) : null])
    if (this.disposed) return
    this.stats.bytes = bytes + (booksFile?.bytes ?? 0)
    this.stats.loadMs = Math.max(ms, booksFile?.ms ?? 0)
    const model = cloneSkinned(gltf.scene)
    model.traverse((o) => {
      const m = o as THREE.SkinnedMesh
      if (m.isMesh) {
        m.frustumCulled = false // skinned poses go far from the bind box
        const geo = m.geometry
        this.stats.triangles += (geo.index ? geo.index.count : geo.attributes.position.count) / 3
        const mats = Array.isArray(m.material) ? m.material : [m.material]
        for (const mat of mats) {
          const sm = mat as THREE.MeshStandardMaterial
          if (sm.isMeshStandardMaterial) sm.envMapIntensity = this.S.furEnv // soft fur, no plastic sheen
        }
        m.castShadow = true // onto the books; she does not shade herself (keeps the painted fur as it is)
      }
      if ((o as THREE.Bone).isBone) this.bones[o.name] = o as THREE.Bone
    })
    this.model = model
    // She turns on the books (slowly, as she lies down and gets up) inside this group; the books stay
    this.turner.name = "Turn"
    this.turner.add(model)
    this.pivot.add(this.turner)
    if (this.opts.debug || process.env.NODE_ENV === "development") (window as unknown as { __ember?: EmberStage }).__ember = this
    this.pivot.rotation.y = deg(this.S.modelYawDeg)

    const mixer = new THREE.AnimationMixer(model)
    this.mixer = mixer
    const clips = new Map(gltf.animations.map((c) => [c.name, c]))
    for (const name of Object.keys(EMBER_CLIPS) as (keyof typeof EMBER_CLIPS)[]) {
      const clip = clips.get(name)
      if (clip) this.actions.set(name, mixer.clipAction(clip))
    }
    const wake = clips.get(EMBER_SLEEP_LOOP.clip)
    if (wake) {
      const sleep = THREE.AnimationUtils.subclip(wake, "sleep", EMBER_SLEEP_LOOP.fromFrame, EMBER_SLEEP_LOOP.toFrame, EMBER_FPS)
      this.actions.set("sleep", mixer.clipAction(sleep))
    }
    mixer.addEventListener("finished", this.onFinished)

    // Frame the poses she takes on the home page (curled up and sitting), put the books under her
    const box = new THREE.Box3()
    const sample = (name: EmberClipName, t: number) => {
      mixer.stopAllAction()
      const a = this.actions.get(name)
      if (!a) return
      a.reset().play()
      a.time = t
      mixer.update(0)
      model.updateMatrixWorld(true)
      const b = new THREE.Box3().setFromObject(model, true)
      box.union(b)
      return b
    }
    const sleepBox = sample("sleep", 0)!.clone()
    const sitFloor = sample("sitting_idle", 0)!.min.y
    // How high each paw joint is when that paw stands on the floor (the paw shades count from there)
    for (const name of ["handL", "handR", "toeL", "toeR"]) {
      const b = this.bones[name]
      if (b) this.pawRest[name] = b.getWorldPosition(new THREE.Vector3()).y - sitFloor
    }
    sample("surprise", 1.6)
    mixer.stopAllAction()
    // Her ground is where her paws stand when she sits. Curled up, her fur reaches a little lower (the clips were
    // made without a floor), so while she lies she is lifted by that much: she rests on the cover, never in it
    const floor = sitFloor
    this.lieLift = Math.max(0, sitFloor - sleepBox.min.y)
    this.modelBaseY = model.position.y
    sleepBox.translate(new THREE.Vector3(0, this.lieLift, 0))
    box.union(sleepBox)
    // Where she touches the cover: the low part of her resting poses (curled up, sitting, surprised, and the moment
    // in the wake-up when she has lifted her head and starts to sit up). Coordinates are her stage's own.
    // Gathered unturned first; each pose then takes the turn she has in it (curled up: her sleeping face toward us)
    const raw: { low: THREE.Vector3[]; pts: THREE.Vector3[]; yaw: number }[] = []
    const yawSit = deg(this.T.sitDeg), yawSleep = deg(this.T.sleepDeg)
    const touch = (name: EmberClipName, t: number, lift: number, yaw: number) => {
      const lowPts: THREE.Vector3[] = [], framePts: THREE.Vector3[] = []
      raw.push({ low: lowPts, pts: framePts, yaw })
      sample(name, t)
      model.position.y = this.modelBaseY + lift
      model.updateMatrixWorld(true)
      const v = new THREE.Vector3()
      model.traverse((o) => {
        const m = o as THREE.SkinnedMesh
        if (!m.isSkinnedMesh) return
        const n = m.geometry.attributes.position.count
        for (let i = 0; i < n; i += 4) {
          m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld)
          if (v.y < floor + this.B.touchBand) lowPts.push(v.clone())
          if (i % 48 === 0) framePts.push(v.clone())
        }
      })
      model.position.y = this.modelBaseY
    }
    touch("sleep", 0, this.lieLift, yawSleep)
    touch("sitting_idle", 0, 0, yawSit)
    touch("surprise", 1.6, 0, yawSit)
    touch("wake_up", EMBER_WAKE.riseFrom, this.lieLift, yawSleep + (yawSit - yawSleep) * this.T.atRise)
    mixer.stopAllAction()
    // She turns about the middle of where she lies and sits
    const mid = new THREE.Box3()
    for (const r of raw.slice(0, 2)) for (const q of r.low) mid.expandByPoint(q)
    const C = mid.getCenter(new THREE.Vector3()).setY(0)
    const lowPts: THREE.Vector3[] = [], framePts: THREE.Vector3[] = []
    for (const r of raw) {
      const rot = new THREE.Matrix4().makeRotationY(r.yaw)
      const turn = (q: THREE.Vector3) => q.clone().sub(C).applyMatrix4(rot).add(C)
      for (const q of r.low) lowPts.push(turn(q))
      if (EMBER_SLEEP.enabled || r.yaw === yawSit) for (const q of r.pts) framePts.push(turn(q))
    }
    this.turner.position.copy(C)
    model.position.x -= C.x
    model.position.z -= C.z
    this.turn = EMBER_SLEEP.enabled ? 1 : 0
    this.turner.rotation.y = EMBER_SLEEP.enabled ? yawSleep : yawSit
    this.turner.updateMatrixWorld(true)
    // Her footprint measured along the stack (the stack may be turned a little under her)
    const booksYaw = deg(this.B.yawDeg)
    const intoStack = new THREE.Matrix4().makeRotationY(-booksYaw)
    const lowB = new THREE.Box3()
    for (const q of lowPts) lowB.expandByPoint(q.clone().applyMatrix4(intoStack))
    const foot = lowB.getSize(new THREE.Vector3())
    const footC = lowB.getCenter(new THREE.Vector3()).applyMatrix4(new THREE.Matrix4().makeRotationY(booksYaw))

    if (!booksFile) {
      // No books: she sits on the page itself. A soft pool of shade and her own soft shadow on an invisible floor
      // make the surface; the camera holds the shade around her paws too
      this.booksTopY = floor
      const w = foot.x * 2.1, d = foot.z * 2.3
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: radialTexture("rgba(6,16,14,0.85)", "rgba(6,16,14,0)", [0.45, "rgba(6,16,14,0.45)"]), transparent: true, depthWrite: false }))
      pool.rotation.x = -Math.PI / 2
      pool.position.set(footC.x, floor - 0.001, footC.z)
      this.pivot.add(pool)
      this.extra.push(pool)
      const catcher = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.6, d * 1.6), new THREE.ShadowMaterial({ opacity: 0.32, depthWrite: false }))
      catcher.rotation.x = -Math.PI / 2
      catcher.position.set(footC.x, floor, footC.z)
      catcher.receiveShadow = true
      this.pivot.add(catcher)
      this.extra.push(catcher)
      for (const sx of [-0.5, 0.5]) for (const sz of [-0.5, 0.5]) this.stackPts.push(new THREE.Vector3(footC.x + sx * w * 0.8, floor, footC.z + sz * d * 0.85))
      box.union(new THREE.Box3().setFromPoints(this.stackPts))
    } else {
    // The provided stack of books (a separate object: never merged with her, never tied to her bones)
    const books = booksFile.gltf.scene.clone()
    books.name = "Book stack"
    books.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      m.castShadow = true
      m.receiveShadow = true
      this.stats.triangles += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3
      // Own copies: the cached file stays as provided
      m.geometry = m.geometry.clone()
      turnTopBook(m.geometry, this.B.topTurnDeg)
      const mat = (m.material as THREE.MeshStandardMaterial).clone()
      mat.envMapIntensity = this.B.envMapIntensity
      gildSpines(mat, this.B.gild)
      m.material = mat
      this.ownCopies.push(m)
    })
    const top = measureTop(books)
    // Spines toward the viewer; the whole stack is scaled evenly so the top cover holds everywhere her paws, body and
    // tail rest, with a margin (her own proportions are never touched)
    const scale = Math.max((foot.x * this.B.room) / top.w, (foot.z * this.B.room) / top.d)
    books.rotation.y = booksYaw
    books.scale.set(scale * this.B.widthK, scale, scale)
    books.updateMatrixWorld(true)
    // The centre of the top cover under the middle of where she rests, the cover's surface at her ground
    const topCentre = top.centre.clone().applyMatrix4(books.matrixWorld)
    books.position.set(footC.x - topCentre.x, floor - topCentre.y, footC.z - topCentre.z)
    books.updateMatrixWorld(true)
    this.pivot.add(books)
    this.books = books
    this.booksTopY = floor
    const stackBox = new THREE.Box3().setFromObject(books)
    // A soft pool of shade under the stack (the background has no floor of its own)
    const shadowTex = radialTexture("rgba(5,14,12,0.95)", "rgba(5,14,12,0)")
    const sz = stackBox.getSize(new THREE.Vector3())
    const under = new THREE.Mesh(new THREE.PlaneGeometry(sz.x * 1.45, sz.z * 1.6), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }))
    under.rotation.x = -Math.PI / 2
    under.position.set((stackBox.min.x + stackBox.max.x) / 2, stackBox.min.y - 0.002, (stackBox.min.z + stackBox.max.z) / 2)
    this.pivot.add(under)
    this.extra.push(under)
    box.union(stackBox)
    // What the camera has to hold: the stack's corners (and her poses, below)
    books.updateMatrixWorld(true)
    books.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      m.geometry.computeBoundingBox()
      const sb = m.geometry.boundingBox!
      for (const x of [sb.min.x, sb.max.x]) for (const y of [sb.min.y, sb.max.y]) for (const z of [sb.min.z, sb.max.z]) this.stackPts.push(new THREE.Vector3(x, y, z).applyMatrix4(m.matrixWorld))
    })
    }
    // Her soft contact shade on the cover (follows her body; wider while she lies)
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: radialTexture("rgba(20,10,4,0.75)", "rgba(20,10,4,0)", [0.5, "rgba(20,10,4,0.4)"]), transparent: true, depthWrite: false, opacity: this.S.contactShade, polygonOffset: true, polygonOffsetFactor: -2 }))
    blob.rotation.x = -Math.PI / 2
    blob.position.y = floor + 0.003
    blob.userData.size = [foot.x, foot.z]
    this.pivot.add(blob)
    this.extra.push(blob)
    this.blob = blob
    // Small soft shades right under each paw: where a paw rests on the cover it darkens a little (fades as it lifts)
    const pawTex = radialTexture("rgba(10,4,1,1)", "rgba(10,4,1,0)", [0.55, "rgba(10,4,1,0.7)"])
    for (const name of ["handL", "handR", "toeL", "toeR"]) {
      const bone = this.bones[name]
      if (!bone) continue
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: pawTex, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -3 }))
      m.rotation.x = -Math.PI / 2
      m.position.y = floor + 0.004
      this.pivot.add(m)
      this.extra.push(m)
      this.pawShades.push({ bone, mesh: m })
    }
    this.framePts = framePts
    this.frame()
    this.pawSize = this.framedBox!.getSize(new THREE.Vector3()).y * 0.11
    this.setupShadows(box)
    this.placeLights()

    if (EMBER_SLEEP.enabled) {
      this.play("sleep", 0)
      this.setState("sleeping")
    } else {
      this.play("sitting_idle", 0)
      this.setState("idle")
    }
    this.clock.start()
    this.lastInteraction = this.clock.elapsedTime
    // Her own little moments (none on the home page): a greeting soon after she appears, a curious look now and then
    if (this.Bh.greet) this.nextCurious = 1.2
    else this.scheduleCurious(0)
    this.updateRunning()
  }

  /** When she next tilts her head on her own (seconds on her clock); Infinity = not on her own */
  private nextCurious = Infinity
  private scheduleCurious(now: number) {
    const r = this.Bh.idleCurious
    this.nextCurious = r ? now + r[0] + Math.random() * (r[1] - r[0]) : Infinity
  }

  /** A small flick of her ear (a reaction; also when someone comes near while she sleeps) */
  twitchEar() {
    if (this.twitchT < 0) this.twitchT = 0
  }

  /** Points the 3/4 camera at the box so it fills the canvas */
  private framePts: THREE.Vector3[] = []
  /** The books: own geometry and material, sharing the cached textures */
  private ownCopies: THREE.Mesh[] = []
  private pawShades: { bone: THREE.Bone; mesh: THREE.Mesh }[] = []
  private pawSize = 0.1
  private pawRest: Record<string, number> = {}
  private stackPts: THREE.Vector3[] = []
  private turner = new THREE.Group()
  /** 0 = turned as she sits, 1 = turned as she sleeps */
  private turn = 1
  private turnVel = 0
  private blob?: THREE.Mesh
  private camBasis = { right: new THREE.Vector3(), up: new THREE.Vector3(), toward: new THREE.Vector3() }

  /**
   * The 3/4 camera fitted to her silhouette: her poses (curled up, sitting, surprised, getting up) and the stack are
   * projected and the camera is moved until they fill the canvas inside the paddings (this.S.pad).
   */
  frame() {
    const S = this.S
    this.pivot.updateMatrix()
    // The lower part of the stack may go below the frame (the canvas fades it out): a resting place, not a pedestal
    let lo = Infinity, hi = -Infinity
    for (const q of this.stackPts) { lo = Math.min(lo, q.y); hi = Math.max(hi, q.y) }
    const cut = lo + (hi - lo) * S.sink
    const stack = this.stackPts.map((q) => new THREE.Vector3(q.x, Math.max(q.y, cut), q.z))
    const pts = [...this.framePts, ...stack].map((q) => q.clone().applyMatrix4(this.pivot.matrix))
    if (!pts.length) return
    const az = deg(S.azimuthDeg), el = deg(S.elevationDeg)
    const toward = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize()
    const fwd = toward.clone().negate()
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize()
    const up = new THREE.Vector3().crossVectors(right, fwd).normalize()
    const aspect = this.camera.aspect || 1
    const tanV = Math.tan(deg(S.fov) / 2), tanH = tanV * aspect
    const bb = new THREE.Box3().setFromPoints(pts)
    const target = bb.getCenter(new THREE.Vector3())
    let dist = bb.getSize(new THREE.Vector3()).length() / tanV
    const pad = S.pad
    const want = { top: 1 - pad.top, bottom: -1 + pad.bottom, side: 1 - pad.side }
    for (let k = 0; k < 12; k++) {
      const cam = target.clone().addScaledVector(toward, dist)
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
      const q = new THREE.Vector3()
      for (const p of pts) {
        q.subVectors(p, cam)
        const z = q.dot(fwd)
        const x = q.dot(right) / (z * tanH), y = q.dot(up) / (z * tanV)
        minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y)
      }
      target.addScaledVector(right, ((minX + maxX) / 2) * dist * tanH)
      target.addScaledVector(up, ((minY + maxY) / 2 - (want.top + want.bottom) / 2) * dist * tanV)
      const need = Math.max((maxX - minX) / (2 * want.side), (maxY - minY) / (want.top - want.bottom))
      dist *= 1 + (need - 1) * 0.85
    }
    dist *= S.margin
    this.camera.fov = S.fov
    this.camera.position.copy(target).addScaledVector(toward, dist)
    this.camera.up.set(0, 1, 0)
    this.camera.lookAt(target)
    this.camera.updateProjectionMatrix()
    this.center.copy(bb.getCenter(new THREE.Vector3()))
    this.camBasis = { right, up, toward }
    this.framedBox = bb
  }

  /**
   * Lights set from the camera's point of view, so every camera keeps the same picture: a soft warm key from the
   * upper left, the arch's glow behind her (rim on the fur), emerald bounce from the scene on the left and below,
   * and the lantern's warm light low on the right.
   */
  placeLights() {
    const S = this.S
    const bb = this.framedBox
    if (!bb) return
    const c = bb.getCenter(new THREE.Vector3())
    const R = bb.getSize(new THREE.Vector3()).length() / 2
    const { right, up, toward } = this.camBasis
    const at = (x: number, y: number, z: number, k: number) => c.clone().addScaledVector(right, x * k).addScaledVector(up, y * k).addScaledVector(toward, z * k)
    this.lights.key.position.copy(at(-0.75, 1.1, 0.8, R * 3))
    const ra = this.S.rimAt
    this.lights.rim.position.copy(at(ra[0], ra[1], ra[2], R * 3))
    const ga = S.glow.at
    this.lights.glow.position.copy(at(ga[0], ga[1], ga[2], R * 3))
    this.lights.emerald.position.copy(at(-1.2, -0.25, 0.2, R * 3))
    const L = S.lantern
    this.lights.lantern.position.copy(at(L.at[0], L.at[1], L.at[2], R))
    ;(this.lights.lantern as THREE.PointLight).intensity = L.intensity * R * R
    for (const l of [this.lights.key, this.lights.rim, this.lights.glow, this.lights.emerald] as THREE.DirectionalLight[]) {
      l.target.position.copy(c)
      if (!l.target.parent) this.scene.add(l.target)
    }
    const key = this.lights.key as THREE.DirectionalLight
    key.shadow.camera.updateProjectionMatrix()
  }

  framedBox?: THREE.Box3
  books?: THREE.Object3D
  booksTopY = 0
  private lieLift = 0
  /** Test stand: play the stretch of the wake-up or leave it out (see EMBER_WAKE) */
  wakeBow: "keep" | "rise" = EMBER_WAKE.bow
  private rising = false

  /**
   * "rise": the wake-up plays until she has lifted her head and opened her eyes; then the lying-down part of the
   * approved falling-asleep clip plays backwards (the two poses match within a degree), so she gets up with her
   * paws stepping on the cover instead of the stretch; then she sits as usual.
   */
  /** Where she is turning to: her sleeping turn while curled up, her sitting turn once she is up */
  private turnTarget() {
    const a = this.current, name = this.currentName, T = this.T
    if (!a) return this.turn
    if (name === "sleep") return 1
    if (name === "wake_up") return a.time < T.wakeFrom ? 1 : 0
    if (name === "fall_asleep") return this.rising ? 0 : a.time >= T.sleepFrom ? 1 : 0
    return 0
  }
  /** A slow, critically damped turn (no snap when a clip changes) */
  private applyTurn(dt: number, snap = false) {
    const target = this.turnTarget()
    if (snap) { this.turn = target; this.turnVel = 0 }
    else {
      const w = 2 / this.T.smoothS, x = w * Math.min(dt, 0.1), e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
      const ch = this.turn - target, tmp = (this.turnVel + w * ch) * Math.min(dt, 0.1)
      this.turnVel = (this.turnVel - w * tmp) * e
      this.turn = target + (ch + tmp) * e
    }
    this.turner.rotation.y = deg(this.T.sitDeg + (this.T.sleepDeg - this.T.sitDeg) * this.turn)
  }
  /** Test stand: put her straight into a pose (turn and lift included) */
  pose(name: EmberClipName, t: number) {
    const a = this.actions.get(name)
    if (!a) return
    this.mixer!.stopAllAction()
    a.reset().play()
    a.time = t
    this.current = a
    this.currentName = name
    this.mixer!.update(0)
    this.applyGround()
    this.applyTurn(0, true)
    this.turner.updateMatrixWorld(true)
    this.renderOnce()
  }

  private wakeSteps(t: number) {
    if (this.state !== "waking") { this.rising = false; return }
    const w = EMBER_WAKE
    if (this.wakeBow === "rise" && !this.rising && this.currentName === "wake_up" && this.current!.time >= w.riseFrom) {
      this.play("fall_asleep", w.riseFade, true)
      const a = this.current!
      a.time = w.riseStart
      a.setEffectiveTimeScale(-w.riseSpeed)
      this.rising = true
    } else if (this.rising && this.current && this.current.time <= w.riseEnd) {
      this.rising = false
      this.play("sitting_idle", w.sitFade)
      this.setState("idle")
      this.lastInteraction = t
    }
  }
  private modelBaseY = 0

  /** How much of the lying lift a clip needs at a moment (0 sitting or standing, 1 curled up) */
  private lieShare(name: string, t: number) {
    const keys = (EMBER_GROUND.lying as Record<string, readonly (readonly [number, number])[]>)[name]
    if (!keys) return 0
    if (t <= keys[0][0]) return keys[0][1]
    for (let i = 1; i < keys.length; i++) {
      const [t1, v1] = keys[i]
      const [t0, v0] = keys[i - 1]
      if (t <= t1) { const x = (t - t0) / (t1 - t0); return v0 + (v1 - v0) * x * x * (3 - 2 * x) }
    }
    return keys[keys.length - 1][1]
  }

  /** Lifts her by the blend of what the playing clips need */
  private applyGround() {
    if (!this.model) return
    let lift = 0, total = 0
    for (const [name, a] of this.actions) {
      if (!a.isRunning() && !a.paused && a !== this.current) continue
      const w = a.getEffectiveWeight()
      if (w <= 0) continue
      lift += w * this.lieShare(name, a.time)
      total += w
    }
    const share = total > 0 ? lift / total : 0
    this.model.position.y = this.modelBaseY + share * this.lieLift
    if (this.blob && this.bones.pelvis) {
      const pp = this.bones.pelvis.getWorldPosition(new THREE.Vector3())
      this.pivot.worldToLocal(pp)
      const [w, d] = this.blob.userData.size as number[]
      const k = 0.5 + 0.5 * share
      this.blob.position.x = pp.x
      this.blob.position.z = pp.z + d * 0.12 * (1 - share)
      this.blob.scale.set(w * 1.05 * k, d * 1.05 * (0.6 + 0.4 * share), 1)
    }
    const v = new THREE.Vector3()
    for (const { bone, mesh } of this.pawShades) {
      bone.getWorldPosition(v)
      this.pivot.worldToLocal(v)
      const h = Math.max(0, v.y - this.booksTopY - (this.pawRest[bone.name] ?? 0))
      const near = Math.max(0, 1 - h / (this.pawSize * 0.5))
      mesh.position.x = v.x
      mesh.position.z = v.z
      ;(mesh.material as THREE.MeshBasicMaterial).opacity = this.S.pawShade * near * near
      mesh.scale.setScalar(this.pawSize * (this.S.pawShadeSize + h / this.pawSize))
    }
  }

  /** Soft shadows from the key light: hers on the top cover, the books' on each other */
  private setupShadows(box: THREE.Box3) {
    const r = this.renderer
    r.shadowMap.enabled = true
    r.shadowMap.type = THREE.PCFSoftShadowMap
    const key = this.lights.key as THREE.DirectionalLight
    key.castShadow = true
    const size = box.getSize(new THREE.Vector3()).length()
    const cam = key.shadow.camera as THREE.OrthographicCamera
    cam.left = cam.bottom = -size * 0.6
    cam.right = cam.top = size * 0.6
    cam.near = 0.01
    cam.far = size * 4
    key.shadow.mapSize.setScalar(this.opts.phone ? 1024 : 2048)
    key.shadow.radius = 6
    key.shadow.bias = -0.0004
    key.shadow.normalBias = 0.02
    cam.updateProjectionMatrix()
  }

  resize(w: number, h: number) {
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    if (this.framePts.length) { this.frame(); this.placeLights() }
    else this.camera.updateProjectionMatrix()
    this.renderOnce()
  }

  // ---------- Animation controller ----------

  play(name: EmberClipName, fade = EMBER_TIMING.fade, once = false) {
    const next = this.actions.get(name)
    if (!next) return false
    next.reset()
    next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity)
    next.clampWhenFinished = once
    next.enabled = true
    next.setEffectiveTimeScale(1).setEffectiveWeight(1)
    next.play()
    if (this.current && this.current !== next && fade > 0) this.current.crossFadeTo(next, fade, false)
    else if (this.current && this.current !== next) this.current.stop()
    this.current = next
    this.currentName = name
    return true
  }

  private setState(s: EmberState) {
    this.state = s
    this.opts.onState?.(s)
  }

  private onFinished = (e: { action: THREE.AnimationAction }) => {
    if (e.action !== this.current) return
    if (this.state === "waking" || this.state === "curious") {
      this.play("sitting_idle", EMBER_TIMING.fadeShort)
      this.setState("idle")
      this.lastInteraction = this.clock.elapsedTime
    } else if (this.state === "fallingAsleep") {
      this.play("sleep", EMBER_TIMING.fadeShort)
      this.setState("sleeping")
    }
  }

  /** What a click, tap or Enter does: wake her, or (awake) a curious start; never restarts a running reaction */
  interact() {
    const t = this.clock.elapsedTime
    this.lastInteraction = t
    if (this.state === "sleeping") this.go("waking")
    else if (this.state === "idle" && t - this.lastCurious > EMBER_TIMING.curiousCooldownS) this.go("curious")
  }

  /** Moves to a state with its clip, if that state can be reached from here */
  go(s: EmberState) {
    if (!this.mixer) return
    const from = this.state
    if (!EMBER_SLEEP.enabled && (s === "fallingAsleep" || s === "sleeping")) return
    if (s === "waking" && from === "sleeping") { this.play("wake_up", EMBER_TIMING.fade, true); this.setState("waking") }
    else if (s === "curious" && from === "idle") { this.play("surprise", EMBER_TIMING.fade, true); this.setState("curious"); this.lastCurious = this.clock.elapsedTime }
    else if (s === "fallingAsleep" && from === "idle") { this.play("fall_asleep", EMBER_TIMING.fade, true); this.setState("fallingAsleep") }
    else if (s === "sleeping" && (from === "idle" || from === "fallingAsleep")) this.go("fallingAsleep")
    else if (s === "idle" && from === "sleeping") this.go("waking")
    this.updateRunning()
  }

  /** Test stand: play any clip directly (states are left as they are) */
  debugPlay(name: EmberClipName, loop: boolean) {
    this.play(name, EMBER_TIMING.fade, !loop)
  }

  /**
   * Test stand: how each clip meets the books. A height map of the stack (rays straight down), then every 5th
   * skinned vertex of hers at each sampled moment. gap = her lowest point above the surface under it (>0 hovers),
   * sink = the deepest point of hers inside the books, edge = her lowest point lies outside the top cover.
   */
  contactCheck(clips: EmberClipName[] = [...this.actions.keys()], step = 1 / 15) {
    if (!this.books || !this.model || !this.mixer) return []
    const stack = new THREE.Box3().setFromObject(this.books)
    const N = 96
    const hm = new Float32Array(N * N).fill(-Infinity)
    const ray = new THREE.Raycaster()
    const down = new THREE.Vector3(0, -1, 0)
    const sx = (stack.max.x - stack.min.x) / N, sz = (stack.max.z - stack.min.z) / N
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      ray.set(new THREE.Vector3(stack.min.x + (i + 0.5) * sx, stack.max.y + 1, stack.min.z + (j + 0.5) * sz), down)
      const h = ray.intersectObject(this.books, true)[0]
      if (h) hm[i * N + j] = h.point.y
    }
    const topY = stack.max.y
    const heightAt = (x: number, z: number) => {
      const i = Math.floor((x - stack.min.x) / sx), j = Math.floor((z - stack.min.z) / sz)
      return i < 0 || j < 0 || i >= N || j >= N ? -Infinity : hm[i * N + j]
    }
    const meshes: THREE.SkinnedMesh[] = []
    this.model.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh) })
    const v = new THREE.Vector3()
    const out: { clip: string; gap: number; sink: number; edge: boolean; minY: number; frames: number; worstT: number }[] = []
    const was = this.currentName
    for (const name of clips) {
      const a = this.actions.get(name)
      if (!a) continue
      const dur = a.getClip().duration
      let gap = Infinity, sink = 0, edge = false, minY = Infinity, worstT = 0, frames = 0
      for (let t = 0; t <= dur + 1e-6; t += step) {
        this.mixer.stopAllAction()
        a.reset().play()
        a.time = Math.min(t, dur - 1e-4)
        this.mixer.update(0)
        this.model.position.y = this.modelBaseY + this.lieShare(name, a.time) * this.lieLift
        this.current = a
        this.currentName = name
        this.applyTurn(0, true)
        this.turner.updateMatrixWorld(true)
        frames++
        let low = Infinity, lowX = 0, lowZ = 0
        for (const m of meshes) {
          const n = m.geometry.attributes.position.count
          for (let k = 0; k < n; k += 5) {
            m.getVertexPosition(k, v).applyMatrix4(m.matrixWorld)
            const h = heightAt(v.x, v.z)
            if (h > -Infinity && h - v.y > sink) { sink = h - v.y; worstT = t }
            if (v.y < low) { low = v.y; lowX = v.x; lowZ = v.z }
          }
        }
        minY = Math.min(minY, low)
        const under = heightAt(lowX, lowZ)
        const g = low - (under > -Infinity ? under : topY)
        if (g < gap) gap = g
        if (Math.abs(under - topY) > (stack.max.y - stack.min.y) * 0.04) edge = true
      }
      out.push({ clip: name, gap: +gap.toFixed(3), sink: +sink.toFixed(3), edge, minY: +minY.toFixed(3), frames, worstT: +worstT.toFixed(2) })
    }
    this.mixer.stopAllAction()
    if (was) { this.current = undefined; this.play(was, 0) }
    return out
  }

  pointerMove(ndcX: number, ndcY: number) {
    this.pointer.set(ndcX, ndcY)
    // Inside the platform she follows the pointer only when it is near her, so she does not fidget while you work
    this.pointerActive = Math.max(Math.abs(ndcX), Math.abs(ndcY)) <= this.Bh.lookRange
    if (this.state === "sleeping" && Math.abs(ndcX) < 1.1 && Math.abs(ndcY) < 1.1) {
      const t = this.clock.elapsedTime
      if (t - this.lastTwitch > EMBER_TIMING.earTwitchCooldownS) { this.lastTwitch = t; this.twitchT = 0 }
    }
    if (Math.abs(ndcX) < 1.2 && Math.abs(ndcY) < 1.2) this.lastInteraction = this.clock.elapsedTime
  }

  pointerLeave() { this.pointerActive = false }

  // ---------- Frame loop ----------

  private frameAcc = 0
  private tick = () => {
    if (!this.mixer || !this.model) return
    // A capped frame rate (inside the platform): skip screen frames until the next of hers is due
    this.frameAcc += this.clock.getDelta()
    if (this.Bh.maxFps > 0 && this.frameAcc < 1 / this.Bh.maxFps - 0.002) return
    const dt = Math.min(this.frameAcc, 0.1)
    this.frameAcc = 0
    const t = this.clock.elapsedTime
    if (this.state === "idle" && t >= this.nextCurious) {
      if (t - this.lastInteraction > 4 || this.nextCurious < 3) this.go("curious")
      this.scheduleCurious(t)
    }
    // three.js writes a bone only when its clip value changes (a still track, or a paused clip, is not rewritten),
    // so the head-follow and ear layers are taken off before the clip and put back on after: nothing piles up
    for (const [bone, q] of this.layerBase) bone.quaternion.copy(q)
    this.mixer.update(this.paused ? 0 : dt * this.speed)
    this.applyGround()
    this.wakeSteps(t)
    this.applyTurn(this.paused ? 0 : dt * this.speed)
    for (const bone of this.layerBones()) {
      const q = this.layerBase.get(bone)
      if (q) q.copy(bone.quaternion)
      else this.layerBase.set(bone, bone.quaternion.clone())
    }
    this.model.updateMatrixWorld(true)
    this.applyLook(dt)
    this.applyEarTwitch(dt)
    if (EMBER_SLEEP.enabled && this.state === "idle" && t - this.lastInteraction > EMBER_TIMING.idleToSleepS) this.go("fallingAsleep")
    this.renderer.render(this.scene, this.camera)
    this.measure(dt)
  }

  /** Clip pose of the bones the layers touch, before the layers */
  private layerBase = new Map<THREE.Bone, THREE.Quaternion>()
  private layerBonesCache?: THREE.Bone[]
  private layerBones() {
    this.layerBonesCache ??= [this.bones.neck2, this.bones.head, this.bones["ear1.L"]].filter(Boolean)
    return this.layerBonesCache
  }

  /** The head follows the pointer, as a layer on top of the clip (taken off again before the next frame) */
  private applyLook(dt: number) {
    const head = this.bones.head, neck = this.bones.neck2
    // Idle, she keeps her face turned a little toward the visitor (still 3/4); a pointer nearby takes over
    const want = this.lookEnabled && this.state === "idle" ? 1 : 0
    this.lookWeight = damp(this.lookWeight, want, 2.5, dt)
    if (!head || !neck || this.lookWeight < 0.002) return
    head.getWorldPosition(this.headPos)
    const hp = this.headPos.clone().project(this.camera)
    const dx = THREE.MathUtils.clamp(this.pointer.x - hp.x, -1.5, 1.5)
    const dy = THREE.MathUtils.clamp(this.pointer.y - hp.y, -1.5, 1.5)
    const ty = this.pointerActive ? THREE.MathUtils.clamp(dx * this.L.maxYaw, -this.L.maxYaw, this.L.maxYaw) : this.L.restYaw
    const tp = this.pointerActive ? THREE.MathUtils.clamp(dy * this.L.maxPitch, -this.L.maxPitch, this.L.maxPitch) : this.L.restPitch
    this.yaw = damp(this.yaw, ty, this.pointerActive ? this.L.follow : this.L.follow * 0.4, dt)
    this.pitch = damp(this.pitch, tp, this.pointerActive ? this.L.follow : this.L.follow * 0.4, dt)
    const w = this.lookWeight
    // World axes: up, and the camera's right (so «up» on screen tilts the head up)
    const up = new THREE.Vector3(0, 1, 0)
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion)
    const turn = (bone: THREE.Bone, share: number) => {
      // +yaw turns the face toward screen-right; +pitch (pointer above) lifts the chin
      const qWorld = new THREE.Quaternion().setFromAxisAngle(up, deg(this.yaw * share * w))
        .multiply(new THREE.Quaternion().setFromAxisAngle(right, deg(-this.pitch * share * w)))
      const pq = bone.parent!.getWorldQuaternion(new THREE.Quaternion())
      const local = pq.clone().invert().multiply(qWorld).multiply(pq)
      bone.quaternion.premultiply(local)
      bone.updateMatrixWorld(true)
    }
    turn(neck, this.L.neckShare)
    turn(head, 1 - this.L.neckShare)
  }

  /** A small flick of the left ear when someone comes near the sleeping fox */
  private applyEarTwitch(dt: number) {
    if (this.twitchT < 0) return
    this.twitchT += dt
    const d = 0.45
    if (this.twitchT > d) { this.twitchT = -1; return }
    const ear = this.bones["ear1.L"]
    if (!ear) return
    const k = Math.sin((this.twitchT / d) * Math.PI) * Math.exp(-this.twitchT * 3)
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(this.pivot.quaternion)
    const pq = ear.parent!.getWorldQuaternion(new THREE.Quaternion())
    const q = new THREE.Quaternion().setFromAxisAngle(fwd, deg(14 * k))
    ear.quaternion.premultiply(pq.clone().invert().multiply(q).multiply(pq))
    ear.updateMatrixWorld(true)
  }

  /** Watches the frame rate: first a lower resolution, then the 2D fox if the device still struggles */
  private measure(dt: number) {
    this.fpsFrames++
    this.fpsT += dt
    if (this.fpsT < 1) return
    this.fps = this.fpsFrames / this.fpsT
    this.fpsFrames = 0
    this.fpsT = 0
    if (this.opts.debug) return
    if (this.fps < 24) this.slowSeconds++
    else this.slowSeconds = Math.max(0, this.slowSeconds - 1)
    if (this.slowSeconds === 3 && this.renderer.getPixelRatio() > 1) { this.renderer.setPixelRatio(1); this.slowSeconds = 0 }
    else if (this.slowSeconds >= 5) this.opts.onFail?.("slow")
  }

  renderOnce() {
    if (this.model) this.renderer.render(this.scene, this.camera)
  }

  private updateRunning() {
    const run = !this.disposed && !!this.model && this.visible && document.visibilityState === "visible"
    if (run === this.running) return
    this.running = run
    if (run) { this.clock.getDelta(); this.renderer.setAnimationLoop(this.tick) }
    else this.renderer.setAnimationLoop(null)
  }

  private onVisibility = () => this.updateRunning()

  private onContextLost = (e: Event) => {
    e.preventDefault()
    this.opts.onFail?.("context-lost")
  }

  getStats(): EmberStats {
    const a = this.current
    return {
      state: this.state,
      clip: this.currentName,
      clipTime: a ? a.time : 0,
      clipDuration: a ? a.getClip().duration : 0,
      fps: Math.round(this.fps),
      triangles: Math.round(this.stats.triangles),
      bytes: this.stats.bytes,
      loadMs: Math.round(this.stats.loadMs),
      dpr: this.renderer.getPixelRatio(),
    }
  }

  clipNames() { return [...this.actions.keys()] }

  /** Test stand: camera angle, framing and the turn of the fox */
  setView(v: { az: number; el: number; fov: number; margin: number; yaw: number }) {
    Object.assign(this.S, { azimuthDeg: v.az, elevationDeg: v.el, fov: v.fov, margin: v.margin })
    this.pivot.rotation.y = deg(v.yaw)
    this.frame()
    this.placeLights()
    this.renderOnce()
  }

  /** Test stand: light strengths */
  setLight(l: { key: number; rim: number; hemi: number; emerald: number; env: number; exposure: number }) {
    this.lights.key.intensity = l.key
    this.lights.rim.intensity = l.rim
    this.lights.hemi.intensity = l.hemi
    this.lights.emerald.intensity = l.emerald
    this.scene.environmentIntensity = l.env
    this.renderer.toneMappingExposure = l.exposure
    this.renderOnce()
  }

  /** Test stand: speed, pause, head follow */
  setPlayback(p: { speed: number; paused: boolean; look: boolean; bow?: "keep" | "rise" }) {
    this.speed = p.speed
    this.paused = p.paused
    this.lookEnabled = p.look
    if (p.bow) this.wakeBow = p.bow
  }
  get pivotObject() { return this.pivot }

  dispose() {
    this.disposed = true
    this.renderer.setAnimationLoop(null)
    this.io?.disconnect()
    document.removeEventListener("visibilitychange", this.onVisibility)
    this.opts.canvas.removeEventListener("webglcontextlost", this.onContextLost)
    this.mixer?.stopAllAction()
    this.mixer?.removeEventListener("finished", this.onFinished)
    // Free the GPU copies; the parsed model stays cached for the next stage on this page
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      if (this.extra.some((x) => x === o || x.getObjectById(o.id))) {
        m.geometry.dispose()
        const mats = Array.isArray(m.material) ? m.material : [m.material]
        mats.forEach((mat) => { (mat as THREE.MeshBasicMaterial).map?.dispose(); mat.dispose() })
      }
    })
    for (const m of this.ownCopies) { m.geometry.dispose(); (m.material as THREE.Material).dispose() }
    this.envTex?.dispose()
    this.renderer.dispose()
    // Gives the browser its drawing context back at once (pages may hold only a few at a time)
    this.renderer.forceContextLoss()
  }
}

/**
 * The provided stack is two separate pieces (lower and upper book). The upper one is turned a few degrees about its
 * own middle, so the stack looks laid by hand. Positions and normals turn together; nothing is stretched or cut.
 */
function turnTopBook(geo: THREE.BufferGeometry, degrees: number) {
  if (!degrees || !geo.index) return
  const pos = geo.attributes.position as THREE.BufferAttribute
  const nor = geo.attributes.normal as THREE.BufferAttribute | undefined
  const n = pos.count
  const parent = new Int32Array(n).map((_, i) => i)
  const find = (x: number) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x] } return x }
  const join = (a: number, b: number) => { a = find(a); b = find(b); if (a !== b) parent[b] = a }
  const idx = geo.index.array
  for (let t = 0; t < idx.length; t += 3) { join(idx[t], idx[t + 1]); join(idx[t], idx[t + 2]) }
  // UV seams split vertices: join those at the same place
  const seen = new Map<string, number>()
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`
    const j = seen.get(k)
    if (j === undefined) seen.set(k, i)
    else join(j, i)
  }
  // The upper book: the piece whose middle is highest
  const parts = new Map<number, { sumY: number; n: number; box: THREE.Box3 }>()
  const v = new THREE.Vector3()
  for (let i = 0; i < n; i++) {
    const p = find(i)
    const e = parts.get(p) ?? { sumY: 0, n: 0, box: new THREE.Box3() }
    e.sumY += pos.getY(i)
    e.n++
    e.box.expandByPoint(v.fromBufferAttribute(pos, i))
    parts.set(p, e)
  }
  if (parts.size < 2) return
  let topId = -1, best = -Infinity
  for (const [id, e] of parts) if (e.n > n * 0.2 && e.sumY / e.n > best) { best = e.sumY / e.n; topId = id }
  const c = parts.get(topId)!.box.getCenter(new THREE.Vector3())
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), deg(degrees))
  for (let i = 0; i < n; i++) {
    if (find(i) !== topId) continue
    v.fromBufferAttribute(pos, i).sub(c).applyQuaternion(q).add(c)
    pos.setXYZ(i, v.x, v.y, v.z)
    if (nor) { v.fromBufferAttribute(nor, i).applyQuaternion(q); nor.setXYZ(i, v.x, v.y, v.z) }
  }
  pos.needsUpdate = true
  if (nor) nor.needsUpdate = true
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
}

/**
 * Gilding on the spines. The colour map has the raised bands of the spines as light lines on the dark leather (no
 * gold of its own); there, and only there, the leather turns to soft gold that catches the light. The map itself is
 * left as it is: this is how the surface reflects, worked out while drawing.
 */
function gildSpines(mat: THREE.MeshStandardMaterial, G: EmberSettings["books"]["gild"]) {
  if (!G.strength) return
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
#ifdef USE_MAP
{
  vec2 gu = vMapUv;
  float spine = step(${G.u[0].toFixed(3)}, gu.x) * step(gu.x, ${G.u[1].toFixed(3)}) * step(${G.v[0].toFixed(3)}, gu.y) * step(gu.y, ${G.v[1].toFixed(3)});
  float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  float gold = spine * smoothstep(${G.lum[0].toFixed(3)}, ${G.lum[1].toFixed(3)}, lum) * ${G.strength.toFixed(3)};
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.56, 0.22) * (0.55 + lum), gold);
  metalnessFactor = mix(metalnessFactor, 1.0, gold);
  roughnessFactor = mix(roughnessFactor, 0.34, gold);
}
#endif`)
  }
  mat.customProgramCacheKey = () => "ember-gild"
}
