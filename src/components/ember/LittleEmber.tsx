"use client"

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { Pause, Play } from "lucide-react"
import { cn } from "@/lib/utils"
import { usePref } from "@/components/shell/prefs"
import { EMBER_DEFAULT_VARIANT, EMBER_EVENT_MAP, EMBER_VARIANTS, applyEmberLight, applyEmberVariant, pickEmberLight, pickEmberVariant, type EmberState, type EmberVariant } from "./config"
import type { EmberStage } from "./engine"
import { EMBER_PROFILES, profileSettings, type EmberEvent, type EmberIntensity, type EmberProfileId, type EmberReaction } from "./profiles"

/** Site events on the «lx-fox» channel → the events a profile answers */
const EVENT_OF: Record<string, EmberEvent> = {
  greet: "greet", awake: "greet", success: "success", hint: "hint", wrong: "hint", complete: "complete",
  achievement: "achievement", portal: "achievement", pet: "pet", idle: "idle",
}

/**
 * Live 3D stages on the page. Each has its own drawing context, and browsers allow only a few: past this many,
 * further foxes stay 2D (the shared model is parsed once per page either way).
 */
const MAX_LIVE = 2
const liveStages = new Set<object>()

/** A long pause in the student's work (no pointer, keys or scrolling): the «idle» event, once per pause */
const IDLE_MS = 3 * 60_000

/**
 * Little Ember, the studio's 3D fox (LittleEmber). Until she is ready, and whenever 3D is not a good idea
 * (no WebGL, reduced motion, data saver, a weak device, a lost GPU context, a slow frame rate), the 2D fox
 * passed as `fallback` stays in her place. The box keeps one size from the first paint, so nothing jumps.
 */
export function LittleEmber({
  width, aspect, fallback, label = "Лисичка Little Ember", className, phone = false, onStage, force, modelUrl, variant,
  profile, intensity, reactions, books, angle, restYaw, glowLevel = 100,
}: {
  width: number
  /** width / height of the box */
  aspect: number
  fallback: ReactNode
  label?: string
  className?: string
  phone?: boolean
  /** Test stand: gets the stage once it is ready */
  onStage?: (stage: EmberStage | null) => void
  /** Test stand: "2d" / "3d" overrides the automatic choice */
  force?: "2d" | "3d"
  /** Test stand: another model file to compare with */
  modelUrl?: string
  /** Composition (camera and books); by default the one in config, or `?ember=a|b|c` */
  variant?: EmberVariant
  /** Where she is (see profiles.ts): sets her behaviour, light, quality and reactions. None = the home page as approved */
  profile?: EmberProfileId
  /** The teacher's choice of how lively she is here (the profile's own by default) */
  intensity?: EmberIntensity
  /** The teacher's choice of her answers to site events (the profile's own by default) */
  reactions?: Record<EmberEvent, EmberReaction[]> | null
  /** Inside the platform: the stack of books under her (default: with books) */
  books?: boolean
  /** Inside the platform: the camera angle, one of the approved compositions */
  angle?: EmberVariant
  /** Inside the platform: where she looks when nobody points near her (degrees, + = right of the screen) */
  restYaw?: number
  /** Her warm light around her, % */
  glowLevel?: number
}) {
  // Inside the platform: the profile and the teacher's choices (the home page keeps its approved path below)
  const inPlatform = !!profile && profile !== "homepage"
  const answers = inPlatform ? reactions ?? EMBER_PROFILES[profile!].reactions : null
  const answersRef = useRef(answers)
  useEffect(() => { answersRef.current = answers })
  const [glow, setGlow] = useState(false)
  const glowTimer = useRef<number | undefined>(undefined)
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useRef<EmberStage | null>(null)
  const [mode, setMode] = useState<"2d" | "loading" | "3d">("2d")
  // A stage hands its drawing context back when it goes (forceContextLoss), so the next one needs a fresh <canvas>
  const [canvasKey, setCanvasKey] = useState(0)
  const [state, setState] = useState<EmberState>("loading")
  // The visitor can switch the 3D fox off (and back on); remembered on this device
  const [emberPref, setEmberPref] = usePref<"3d" | "2d">("lx-ember", "3d")
  const optOut = emberPref === "2d"
  const toggleMotion = () => setEmberPref(optOut ? "3d" : "2d")
  const height = Math.round(width / aspect)

  /** Her answer to a site event, made of approved movement only (see profiles.ts) */
  const react = useCallback((ev: EmberEvent) => {
    const list = answersRef.current?.[ev] ?? []
    const s = stage.current
    for (const a of list) {
      if (a === "tilt") s?.go("curious")
      else if (a === "ears") s?.twitchEar()
      else if (a === "glow") {
        setGlow(true)
        window.clearTimeout(glowTimer.current)
        glowTimer.current = window.setTimeout(() => setGlow(false), 1600)
      }
    }
  }, [])
  useEffect(() => () => window.clearTimeout(glowTimer.current), [])

  const fail = useCallback(() => {
    if (stage.current) { liveStages.delete(stage.current); setCanvasKey((k) => k + 1) }
    stage.current?.dispose()
    stage.current = null
    onStage?.(null)
    setMode("2d")
  }, [onStage])

  // Decide and load: only after the page is idle and the box is on screen
  useEffect(() => {
    if (force === "2d") return
    if (force !== "3d" && (optOut || !canUse3D())) return
    let cancelled = false
    let idleId: number | undefined
    const start = async () => {
      if (cancelled || !canvas.current) return
      // Enough live foxes on this page already: this one stays 2D
      if (liveStages.size >= MAX_LIVE) return
      setMode("loading")
      try {
        const { EmberStage } = await import("./engine")
        if (cancelled || !canvas.current) return
        let settings
        if (inPlatform) {
          settings = profileSettings(profile!, { intensity, books, angle, restYaw })
          // Her greeting is one of the reactions the teacher chooses (played below, once she is ready)
          settings.behaviour.greet = false
        } else {
          applyEmberVariant(variant ?? pickEmberVariant())
          applyEmberLight(pickEmberLight())
        }
        const s = new EmberStage({ canvas: canvas.current, phone, onFail: fail, onState: setState, debug: !!onStage, modelUrl, settings })
        stage.current = s
        liveStages.add(s)
        const r = canvas.current.getBoundingClientRect()
        s.resize(r.width, r.height)
        await s.init()
        if (cancelled) { s.dispose(); return }
        s.resize(r.width, r.height)
        setMode("3d")
        onStage?.(s)
        if (inPlatform) window.setTimeout(() => { if (stage.current === s) react("greet") }, 1200)
      } catch (err) {
        console.warn("Little Ember: 3D is off, the 2D fox stays", err)
        if (!cancelled) fail()
      }
    }
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
      if (ric) idleId = ric(() => void start(), { timeout: 2500 })
      else idleId = window.setTimeout(() => void start(), 600)
    }, { rootMargin: "200px" })
    if (box.current) io.observe(box.current)
    return () => {
      cancelled = true
      io.disconnect()
      if (idleId) {
        const cic = (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback
        if (cic) cic(idleId)
        window.clearTimeout(idleId)
      }
      if (stage.current) {
        liveStages.delete(stage.current)
        stage.current.dispose()
        setCanvasKey((k) => k + 1)
      }
      stage.current = null
      onStage?.(null)
      setMode("2d")
    }
    // react is stable (reads the current choices from a ref)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [force, phone, fail, onStage, modelUrl, optOut, variant, profile, intensity, books, angle, restYaw])

  // Size changes
  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect()
      stage.current?.resize(r.width, r.height)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // The pointer anywhere on the page: she looks at it when awake (no effect on scrolling or clicks elsewhere)
  useEffect(() => {
    if (mode !== "3d") return
    const move = (e: PointerEvent) => {
      const el = canvas.current
      if (!el || !stage.current) return
      const r = el.getBoundingClientRect()
      stage.current.pointerMove(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1))
    }
    const leave = () => stage.current?.pointerLeave()
    window.addEventListener("pointermove", move, { passive: true })
    document.documentElement.addEventListener("pointerleave", leave)
    return () => {
      window.removeEventListener("pointermove", move)
      document.documentElement.removeEventListener("pointerleave", leave)
    }
  }, [mode])

  // Site events (the same channel the 2D fox listens to)
  useEffect(() => {
    if (mode !== "3d") return
    const on = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail
      if (inPlatform) {
        const ev = EVENT_OF[detail]
        if (ev) react(ev)
        return
      }
      const next = EMBER_EVENT_MAP[detail]
      if (next) stage.current?.go(next)
    }
    window.addEventListener("lx-fox", on)
    return () => window.removeEventListener("lx-fox", on)
  }, [mode, inPlatform, react])

  // A long pause in the student's work: her «idle» answer, once per pause (only where the profile has one)
  useEffect(() => {
    if (mode !== "3d" || !inPlatform) return
    let timer = 0
    const arm = () => { window.clearTimeout(timer); timer = window.setTimeout(() => react("idle"), IDLE_MS) }
    const events = ["pointermove", "keydown", "scroll", "pointerdown"] as const
    for (const ev of events) window.addEventListener(ev, arm, { passive: true })
    arm()
    return () => {
      window.clearTimeout(timer)
      for (const ev of events) window.removeEventListener(ev, arm)
    }
  }, [mode, inPlatform, react])

  const live = mode === "3d"
  // The lower books may run under the bottom edge: it fades them softly into the scene
  const sink = EMBER_VARIANTS[variant ?? EMBER_DEFAULT_VARIANT].books.sink
  const fade = sink > 0 ? "linear-gradient(to bottom, #000 78%, transparent 99%)" : undefined
  const action = state === "sleeping" ? "разбудить" : state === "idle" ? "позвать" : ""

  return (
    <div ref={box} className={cn("relative select-none", className)} style={{ width, height }}>
      {/* Her warm light inside the platform: brightens for a moment as she answers a success */}
      {inPlatform && (
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-x-[6%] top-[8%] bottom-0 rounded-[50%] bg-[radial-gradient(closest-side,rgba(255,206,132,0.42),rgba(229,180,110,0.12)_55%,transparent)] transition-opacity duration-700 motion-reduce:transition-none",
          )}
          style={{ opacity: !live ? 0 : (glowLevel / 100) * (glow ? 1 : 0.35) }}
        />
      )}
      {/* The 2D fox: until the 3D one is ready, and as the fallback */}
      <div
        className={cn("absolute inset-x-0 bottom-0 flex justify-center transition-opacity duration-700", live ? "pointer-events-none top-0 overflow-hidden opacity-0" : "opacity-100")}
        aria-hidden={live}
        // Hidden behind the 3D fox: its buttons are out of the tab order too
        inert={live}
      >
        {fallback}
      </div>
      <canvas
        key={canvasKey}
        ref={canvas}
        role={live ? "button" : undefined}
        tabIndex={live ? 0 : -1}
        aria-label={live ? `${label}${action ? `: ${action}` : ""}` : undefined}
        aria-hidden={!live}
        data-paw="off"
        style={fade ? { maskImage: fade, WebkitMaskImage: fade } : undefined}
        onClick={() => (inPlatform ? react("pet") : stage.current?.interact())}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (inPlatform) react("pet"); else stage.current?.interact() }
        }}
        className={cn(
          "absolute inset-0 h-full w-full rounded-card outline-none transition-opacity duration-700 [touch-action:pan-y] focus-visible:ring-2 focus-visible:ring-lx-sand/60",
          live ? "cursor-pointer opacity-100" : "pointer-events-none opacity-0",
        )}
      />
      {(live || optOut) && (
        <button
          type="button"
          onClick={toggleMotion}
          aria-pressed={optOut}
          aria-label={optOut ? "Включить объёмную лисичку" : "Остановить анимацию лисички"}
          title={optOut ? "Включить объёмную лисичку" : "Остановить анимацию"}
          // Small and quiet in the corner (a 44 px target around a 28 px disc), brighter on hover and focus
          className="group absolute top-1 end-1 z-20 grid size-11 place-items-center rounded-full text-lx-cream/55 transition-colors duration-200 hover:text-lx-cream focus-visible:text-lx-cream focus-visible:outline-offset-[-6px]"
        >
          <span aria-hidden="true" className="grid size-7 place-items-center rounded-full border border-lx-cream/12 bg-lx-deep/35 shadow-[0_2px_10px_rgba(0,0,0,0.25)] backdrop-blur-sm transition-[background-color,border-color,transform] duration-200 group-hover:border-lx-cream/30 group-hover:bg-lx-deep/55 group-active:scale-95">
            {optOut ? <Play className="size-3 translate-x-px" /> : <Pause className="size-3" />}
          </span>
        </button>
      )}
    </div>
  )
}

/** 3D only where it will look good and not cost the visitor: WebGL 2, no reduced motion, no data saver, a decent device */
function canUse3D() {
  try {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false
    const nav = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string }; deviceMemory?: number }
    if (nav.connection?.saveData) return false
    if (nav.connection?.effectiveType && /(^|-)(2g|3g)$/.test(nav.connection.effectiveType)) return false
    if (nav.deviceMemory !== undefined && nav.deviceMemory < 4) return false
    if ((navigator.hardwareConcurrency || 4) < 4) return false
    // Probed once per page, and the probe's drawing context is handed back at once (browsers allow only a few)
    if (webgl2 === undefined) {
      const gl = document.createElement("canvas").getContext("webgl2")
      webgl2 = !!gl
      gl?.getExtension("WEBGL_lose_context")?.loseContext()
    }
    return webgl2
  } catch {
    return false
  }
}
let webgl2: boolean | undefined
