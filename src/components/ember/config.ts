/**
 * Little Ember: every setting of the 3D fox in one place (EmberConfiguration).
 * The model and its clips are the approved exports of the Little Ember project
 * (C:\Users\lizal\Documents\Little Ember\export\*_blink.glb), merged into one web file by
 * scripts in that project's history (see docs/little-ember.md). Never edit the look of the fox here:
 * only the stage around her (camera, light, books) and the behaviour.
 */

// v2 = v1 with its two JPEG normal maps re-encoded as WebP (5.6 MB instead of 8.9 MB); geometry, clips and the
// other textures are byte for byte the same (audit 12.12.2026, docs/little-ember-review/13-normal-webp/rebuild-normal-webp.cjs).
// v1 stays in public/ember for pages that were opened before this version
export const EMBER_MODEL_URL = "/ember/little-ember.v2.glb"

/**
 * Her ground. The clips were made without a floor: sitting, her paws stand at one height; curled up, her fur reaches
 * ~3.5 cm lower. The books' top cover is set at the sitting height and she is lifted while she lies.
 * Keys: [clip time in seconds, share of the lift] (eased between keys), measured on the clips.
 */
export const EMBER_GROUND = {
  lying: {
    sleep: [[0, 1]],
    wake_up: [[9.0, 1], [9.8, 0]], // sits up at 9.3–9.8 s
    fall_asleep: [[6.0, 0], [6.5, 1.35], [7.1, 1.05], [7.4, 1]], // lies down at 6.2–6.4 s; the fur dips a little more for a moment
  },
} as const

/**
 * The stretch ("bow") in the approved wake-up, 6.9–9.2 s, takes her chest and cape ~17 cm below her paws (the clip
 * was made without a floor): on a book they go into the cover. "keep" plays the wake-up as approved; "rise" plays it
 * until 5.6 s (head up, eyes open), then the lying-down part of the approved falling-asleep clip backwards
 * (7.6 → 5.2 s, the poses at the joins match within a degree), so she gets up with her paws stepping on the cover.
 */
export const EMBER_WAKE = {
  bow: "rise" as "keep" | "rise",
  riseFrom: 5.6,
  riseStart: 7.6,
  riseEnd: 5.2,
  riseSpeed: 0.8,
  riseFade: 0.25,
  sitFade: 0.6,
}

/** The provided stack of two old books (LexIvrit-book-stack-v2.glb, copied unchanged) and how it sits under her */
/**
 * Her turn on the books. Curled up, her sleeping face looks about 110° away from where it looks when she sits, so
 * she settles in turned toward us and turns slowly back as she gets up (and the other way as she lies down), the
 * way a fox turns on its bed. Degrees, the whole composition included; set by the chosen composition.
 */
export const EMBER_TURN = {
  sitDeg: 0,
  sleepDeg: -70,
  /** Wake-up: she starts to turn when she lifts her head (s into the clip) */
  wakeFrom: 3.0,
  /** Fall-asleep: she starts to turn as she begins to lie down (s into the clip) */
  sleepFrom: 5.0,
  /** How far she has turned when she starts to sit up (for the footprint on the cover) */
  atRise: 0.55,
  /** Ease of the turn, seconds (about three times this to turn all the way) */
  smoothS: 0.9,
}

export const EMBER_BOOKS = {
  /** Without the books she sits on the page itself, with a soft contact shade (inside lessons; the file is not loaded) */
  show: true,
  /**
   * The same approved stack with its three textures stored as WebP (EXT_texture_webp, built by
   * docs/little-ember-review/12-final/rebuild-books-webp.cjs): 3.4 MB instead of 7.0 MB, geometry byte for byte the same.
   * The original file stays next to it unchanged (book-stack.v2.glb); going back is this one line.
   */
  url: "/ember/book-stack.v2-webp.glb",
  /** The top cover is this much larger than where she rests (paws, body, tail); the stack is scaled evenly to it */
  room: 1.1,
  /** Her points this close to the cover count as resting on it */
  touchBand: 0.06,
  /** A small extra turn of the stack so the spines and gilding catch the light */
  yawDeg: 0,
  /** Reflections on leather and gilding */
  envMapIntensity: 0.35,
  /** Narrower than the provided stack along its long side (the only stretch of it, asked for) */
  widthK: 0.87,
  /** The upper book turned against the lower one, degrees (the two books are separate pieces in the file) */
  topTurnDeg: 6,
  /** Gilding on the spines' raised bands: where the spines lie in the colour map (u, v), how light a band is */
  gild: { strength: 0.9, u: [0.32, 0.62] as [number, number], v: [0.12, 0.222] as [number, number], lum: [0.1, 0.24] as [number, number] },
}

/** Clip names inside the web file → the approved export each came from */
export const EMBER_CLIPS = {
  sitting_idle: "LE_sitting_idle_v1_blink",
  wake_up: "LE_wake_up_v2_blink",
  fall_asleep: "LE_fall_asleep_v1_blink",
  surprise: "LE_surprise_v2_blink",
  happy: "LE_happy_v1_blink",
  jump: "LE_jump_v1_blink",
  walk: "LE_walk_v3_blink",
  run: "LE_run_v2_blink",
} as const

export type EmberClipName = keyof typeof EMBER_CLIPS | "sleep"

/** The clips are baked at 30 fps */
export const EMBER_FPS = 30

/**
 * Sleep has no clip of its own yet: the loop is frames 0–50 of the approved wake-up (the curled-up breathing
 * before she stirs). Frame 50 matches frame 0 (sum of joint differences 0.22°), so it loops without a seam.
 * The approved fall-asleep ends on that same frame 0, and the wake-up starts on it.
 */
export const EMBER_SLEEP_LOOP = { clip: "wake_up" as const, fromFrame: 0, toFrame: 50 }

/** How the poses chain (checked on the exports): sleep ⇄ wake_up / fall_asleep ⇄ sitting_idle ⇄ surprise.
 *  happy, jump, walk and run start from the standing pose: there is no sit-up / sit-down clip yet. */
export const EMBER_STANDING_CLIPS: EmberClipName[] = ["happy", "jump", "walk", "run"]

export const EMBER_TIMING = {
  /** Cross-fades between compatible clips, seconds */
  fade: 0.45,
  fadeShort: 0.25,
  /** Awake and left alone this long → she nods off (fall_asleep) */
  idleToSleepS: 45,
  /** A second tap on the awake fox plays «surprise» no more often than this */
  curiousCooldownS: 6,
  /** Ear twitch when the pointer comes near the sleeping fox */
  earTwitchCooldownS: 4,
}

export const EMBER_LOOK = {
  /** Head follow limits, degrees */
  maxYaw: 26,
  maxPitch: 12,
  /** Share of the turn taken by the neck (the rest by the head) */
  neckShare: 0.35,
  /** Smoothing: higher = quicker (1/s) */
  follow: 3.2,
  /** With no pointer near, her face rests turned this much toward the visitor (+ = toward screen-right) */
  restYaw: 14,
  restPitch: 2,
}

export const EMBER_STAGE = {
  /** Camera (set by the chosen composition, see EMBER_VARIANTS): around her, degrees; 0 = straight in front of her */
  fov: 24,
  azimuthDeg: 42,
  elevationDeg: 14,
  /** Room left around her silhouette in the canvas, in parts of the half-height / half-width */
  pad: { top: 0.06, bottom: 0.05, side: 0.04 },
  /** 1 = fitted tight to her poses and the stack; more = further away */
  margin: 1,
  /** Turn of the whole composition (her and the books together) */
  modelYawDeg: 0,
  /** Tone curve. Neutral keeps the painted colours of the fur and the books (AgX washed the orange out to peach) */
  toneMapping: "neutral" as "agx" | "neutral" | "aces",
  exposure: 1.0,
  envIntensity: 0.3,
  /** Reflections on her fur: low, so it never looks like plastic */
  furEnv: 0.45,
  // A soft, slightly cool key keeps the fur from turning salmon; warmth comes from the arch and the lantern
  hemi: { sky: "#f4ede2", ground: "#1d4d42", intensity: 0.75 },
  key: { color: "#fff1e2", intensity: 1.35 },
  /** The arch's glow behind her: a warm rim on the fur */
  rim: { color: "#ffd9a6", intensity: 1.5 },
  rimAt: [0.55, 0.8, -1.2] as [number, number, number],
  /**
   * The arch's golden glow on the edges of her fur, ears and tail: from behind her, level with her (a touch below
   * level, so it never falls on the flat cover she sits on — from this low camera the cover would mirror it)
   */
  glow: { color: "#ffc35a", intensity: 7, at: [0.65, 0.1, -1.15] as [number, number, number] },
  /** Emerald bounce from the scene around her */
  emerald: { color: "#3d9a84", intensity: 0.7 },
  /** The lantern: right of her, low, a little in front (in units of her size, from the camera's point of view) */
  lantern: { color: "#ffaa55", intensity: 3.2, at: [1.05, -0.55, 0.55] as [number, number, number] },
  /** Part of the stack (from below) left under the bottom edge of the canvas, which fades it out */
  sink: 0,
  /** Her soft shade on the cover */
  contactShade: 0.68,
  /** The small shades under her paws */
  pawShade: 1,
  /** Size of each paw shade at rest, in paw sizes */
  pawShadeSize: 1.3,
  /** Device pixel ratio caps */
  dprDesktop: 1.5,
  dprPhone: 1.25,
}

export type EmberVariant = "a" | "b" | "c"

/**
 * Three compositions to compare (same fox, same books, same light). `seeSit` / `seeSleep`: from how far to her
 * side the camera sees her when she sits and when she sleeps (0 = straight in front of her face): around 110° her
 * curled-up sleeping face is turned to us; sitting, 30–55° is a 3/4 view.
 */
export const EMBER_VARIANTS: Record<EmberVariant, {
  label: string
  camera: { az: number; el: number; fov: number }
  fox: { seeSit: number; seeSleep: number }
  pad: { top: number; bottom: number; side: number }
  books: { room: number; yawDeg: number; sink: number }
  /** Where the 2D lantern stands next to the canvas, in % of the canvas box */
  lantern: { end: number; bottom: number }
}> = {
  a: {
    label: "А · уютная 3/4",
    camera: { az: 0, el: 7, fov: 24 },
    fox: { seeSit: 40, seeSleep: 120 },
    pad: { top: 0.05, bottom: 0.04, side: 0.05 },
    books: { room: 0.95, yawDeg: -42, sink: 0 },
    lantern: { end: 3, bottom: 4 },
  },
  b: {
    label: "Б · на уровне глаз, как на 2D",
    camera: { az: 0, el: 3, fov: 22 },
    fox: { seeSit: 50, seeSleep: 125 },
    pad: { top: 0.04, bottom: 0.03, side: 0.04 },
    books: { room: 0.9, yawDeg: -55, sink: 0 },
    lantern: { end: 1, bottom: 3 },
  },
  c: {
    label: "В · чуть выше, видна обложка",
    camera: { az: 0, el: 11, fov: 26 },
    fox: { seeSit: 32, seeSleep: 118 },
    pad: { top: 0.05, bottom: 0.05, side: 0.05 },
    books: { room: 1.0, yawDeg: -30, sink: 0 },
    lantern: { end: 4, bottom: 6 },
  },
}

export const EMBER_DEFAULT_VARIANT: EmberVariant = "a"

/** Sets the camera, her turns and the books for a composition (before the stage is built) */
export function applyEmberVariant(v: EmberVariant, to: Pick<EmberSettings, "stage" | "turn" | "books"> = { stage: EMBER_STAGE, turn: EMBER_TURN, books: EMBER_BOOKS }) {
  const V = EMBER_VARIANTS[v]
  Object.assign(to.stage, { azimuthDeg: V.camera.az, elevationDeg: V.camera.el, fov: V.camera.fov, pad: { ...V.pad }, margin: 1, sink: V.books.sink })
  Object.assign(to.turn, { sitDeg: V.camera.az - V.fox.seeSit, sleepDeg: V.camera.az - V.fox.seeSleep })
  Object.assign(to.books, { room: V.books.room, yawDeg: V.books.yawDeg })
}

/** `?ember=a|b|c` on the page picks a composition to compare; otherwise the default */
/** Sleep is switched off for now (the curled-up pose did not look right): she sits, looks around, tilts her head */
export const EMBER_SLEEP = { enabled: false }

export type EmberLight = "portal" | "lantern" | "cinema"

/**
 * Light setups to compare (same fox, same books). All keep her texture colours: no recolouring, only light.
 * Directions are from the camera's point of view; the rim comes from the glowing arch behind her.
 */
export const EMBER_LIGHTS: Record<EmberLight, {
  label: string
  toneMapping: "neutral" | "aces"
  exposure: number
  env: number
  furEnv: number
  booksEnv: number
  hemi: { sky: string; ground: string; intensity: number }
  key: { color: string; intensity: number }
  rim: { color: string; intensity: number }
  emerald: { color: string; intensity: number }
  lantern: { color: string; intensity: number }
}> = {
  portal: {
    label: "1 · Свет портала",
    toneMapping: "neutral", exposure: 1.0, env: 0.22, furEnv: 0.3, booksEnv: 0.3,
    hemi: { sky: "#f3e9dc", ground: "#18463c", intensity: 0.5 },
    key: { color: "#fff0de", intensity: 1.7 },
    rim: { color: "#ffc98a", intensity: 3.2 },
    emerald: { color: "#2f8f78", intensity: 0.55 },
    lantern: { color: "#ffa04a", intensity: 2.6 },
  },
  lantern: {
    label: "2 · Тёплый фонарь",
    toneMapping: "neutral", exposure: 0.98, env: 0.2, furEnv: 0.28, booksEnv: 0.3,
    hemi: { sky: "#efe4d6", ground: "#163f37", intensity: 0.42 },
    key: { color: "#fff2e4", intensity: 1.25 },
    rim: { color: "#ffcf94", intensity: 2.2 },
    emerald: { color: "#2f8f78", intensity: 0.5 },
    lantern: { color: "#ff9a40", intensity: 6.0 },
  },
  cinema: {
    label: "3 · Кино (контрастнее)",
    toneMapping: "aces", exposure: 0.92, env: 0.2, furEnv: 0.3, booksEnv: 0.28,
    hemi: { sky: "#f0e6d8", ground: "#15403a", intensity: 0.38 },
    key: { color: "#fff0dc", intensity: 2.1 },
    rim: { color: "#ffc27c", intensity: 3.6 },
    emerald: { color: "#2b8a73", intensity: 0.6 },
    lantern: { color: "#ffa04a", intensity: 3.2 },
  },
}

export const EMBER_DEFAULT_LIGHT: EmberLight = "cinema"

export function applyEmberLight(l: EmberLight, to: Pick<EmberSettings, "stage" | "books"> = { stage: EMBER_STAGE, books: EMBER_BOOKS }) {
  const L = EMBER_LIGHTS[l]
  Object.assign(to.stage, {
    toneMapping: L.toneMapping, exposure: L.exposure, envIntensity: L.env, furEnv: L.furEnv,
    hemi: { ...L.hemi }, key: { ...L.key }, rim: { ...L.rim }, emerald: { ...L.emerald },
    lantern: { ...to.stage.lantern, color: L.lantern.color, intensity: L.lantern.intensity },
  })
  to.books.envMapIntensity = L.booksEnv
}

// The approved light («Кино») is the stage default
applyEmberLight(EMBER_DEFAULT_LIGHT)

/**
 * How one stage behaves (set by the section it is in, see profiles.ts). The home page keeps the approved
 * behaviour: no greeting, no curious looks on her own, the pointer followed anywhere on the page.
 */
export interface EmberBehaviour {
  /** A curious tilt soon after she appears */
  greet: boolean
  /** Left alone and awake, a curious tilt now and then: [shortest, longest] pause in seconds; null = never */
  idleCurious: [number, number] | null
  /** How far her head follows the pointer (1 = as on the home page, 0 = not at all) */
  lookScale: number
  /** The pointer is followed only this close to her, in her canvas sizes from its middle (Infinity = anywhere) */
  lookRange: number
  /** Frame rate cap (0 = the screen's rate). Her clips are baked at 30 fps, so 30 keeps every pose */
  maxFps: number
}

export const EMBER_HOME_BEHAVIOUR: EmberBehaviour = { greet: false, idleCurious: null, lookScale: 1, lookRange: Infinity, maxFps: 0 }

/** Everything one stage reads: its own copy, so two stages on one page never change each other */
export interface EmberSettings {
  stage: typeof EMBER_STAGE
  books: typeof EMBER_BOOKS
  turn: typeof EMBER_TURN
  look: typeof EMBER_LOOK
  behaviour: EmberBehaviour
}

/** A stage's own settings: the approved defaults, with a composition and a light set on the copy */
export function emberSettings(o: { variant?: EmberVariant; light?: EmberLight; behaviour?: Partial<EmberBehaviour> } = {}): EmberSettings {
  const s: EmberSettings = {
    stage: structuredClone(EMBER_STAGE),
    books: structuredClone(EMBER_BOOKS),
    turn: structuredClone(EMBER_TURN),
    look: structuredClone(EMBER_LOOK),
    behaviour: { ...EMBER_HOME_BEHAVIOUR, ...o.behaviour },
  }
  if (o.variant) applyEmberVariant(o.variant, s)
  if (o.light) applyEmberLight(o.light, s)
  return s
}

/** `?light=portal|lantern|cinema` compares light setups */
export function pickEmberLight(): EmberLight {
  if (typeof window === "undefined") return EMBER_DEFAULT_LIGHT
  const q = new URLSearchParams(window.location.search).get("light")
  return q === "portal" || q === "lantern" || q === "cinema" ? q : EMBER_DEFAULT_LIGHT
}

export function pickEmberVariant(): EmberVariant {
  if (typeof window === "undefined") return EMBER_DEFAULT_VARIANT
  const q = new URLSearchParams(window.location.search).get("ember")
  return q === "a" || q === "b" || q === "c" ? q : EMBER_DEFAULT_VARIANT
}

/** The box the fox lives in: width / height (taller than the 2D fox, so she has room to sit up) */
export const EMBER_BOX_ASPECT = { wide: 1.12, phone: 1.0 }

export type EmberState = "loading" | "sleeping" | "waking" | "idle" | "curious" | "fallingAsleep"

/** Site events (the existing `foxReact` channel, «lx-fox») → what Little Ember does */
export const EMBER_EVENT_MAP: Record<string, EmberState | null> = {
  awake: "waking",
  pet: "waking",
  curious: "curious",
  hint: "curious",
  // success / complete / achievement want «happy», which starts standing: wait for a sit-up clip
  success: null,
  complete: null,
  achievement: null,
}
