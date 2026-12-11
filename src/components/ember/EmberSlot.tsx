"use client"

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { cn } from "@/lib/utils"
import { useMediaQuery } from "@/components/shell/prefs"
import { EMBER_GAZE, EMBER_SECTION_DEFAULTS, EMBER_SECTIONS, type EmberAudience, type EmberSection, type EmberSectionId } from "@/lib/ember-settings"
import { LittleEmber } from "./LittleEmber"
import { EMBER_PROFILES } from "./profiles"

// The teacher's settings, fetched once per page (every fox on the page shares the answer)
let settingsPromise: Promise<Record<EmberSectionId, EmberSection> | null> | null = null
function loadSections() {
  settingsPromise ??= fetch("/api/ember/settings", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((j: { sections?: Record<EmberSectionId, EmberSection> } | null) => j?.sections ?? null)
    .catch(() => null)
  return settingsPromise
}

// The closed test stand only: a few choices laid over the saved ones, to compare variants on the real pages
const StandOverride = createContext<Partial<EmberSection> | null>(null)
export function EmberStandOverride({ value, children }: { value: Partial<EmberSection> | null; children: ReactNode }) {
  return <StandOverride.Provider value={value}>{children}</StandOverride.Provider>
}

/** This section's settings: the teacher's, or the defaults if they cannot be read; null for a moment while loading */
export function useEmberSection(id: EmberSectionId, given?: EmberSection): EmberSection | null {
  const over = useContext(StandOverride)
  const [s, setS] = useState<EmberSection | null>(given ?? null)
  useEffect(() => {
    if (given) return
    let alive = true
    // Never keep a page waiting: after a short while the defaults are used
    const t = window.setTimeout(() => { if (alive) setS((v) => v ?? EMBER_SECTION_DEFAULTS[id]) }, 1500)
    void loadSections().then((all) => { if (alive) setS(all?.[id] ?? EMBER_SECTION_DEFAULTS[id]) })
    return () => { alive = false; window.clearTimeout(t) }
  }, [id, given])
  const out = given ?? s
  return out && over ? { ...out, ...over } : out
}

/**
 * A still picture of the approved 3D fox (rendered from the same model, sitting): the light version for phones and
 * slow connections, and what shows while the 3D one loads, so she looks the same everywhere
 */
export function EmberStill({ books, width, aspect, alt, className }: { books: boolean; width: number; aspect: number; alt: string; className?: string }) {
  return (
    <div className={cn("relative flex items-end justify-center", className)} style={{ width, height: Math.round(width / aspect) }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a small fixed picture, no resizing service needed */}
      <img
        src={books ? "/ember/stills/little-ember-books.v1.webp" : "/ember/stills/little-ember.v1.webp"}
        alt={alt}
        width={width}
        className="pointer-events-none h-full w-full select-none object-contain object-bottom"
        loading="lazy"
        decoding="async"
        draggable={false}
      />
    </div>
  )
}

/**
 * Little Ember in one place of the platform, as the teacher set it for the section («Управление Little Ember»):
 * on computers 3D, the drawn fox or nothing; on phones a still of the 3D fox, the drawn fox or nothing.
 */
export function EmberSlot({
  section, fallback, className, label = "Лисичка Little Ember", settings, phone: phoneView, audience = "adult",
}: {
  section: Exclude<EmberSectionId, "homepage">
  /** The drawn fox the page had, shown as it was where the teacher chose «Рисованная» */
  fallback: ReactNode
  className?: string
  label?: string
  /** Settings to use instead of the saved ones (the teacher's preview) */
  settings?: EmberSection
  /** The teacher's preview: show it as on a phone (or a computer) whatever the screen */
  phone?: boolean
  /** Who the student is: her behaviour is set apart for adults and children */
  audience?: EmberAudience
}) {
  const s = useEmberSection(section, settings)
  const narrow = !useMediaQuery("(min-width: 768px)", true)
  const phone = phoneView ?? narrow
  // The welcome fox is large: on low screens (laptops) she keeps to about half the height
  const low = !useMediaQuery("(min-height: 800px)", true) && phoneView === undefined
  if (!s) return <div className={className} aria-hidden="true" />
  const p = EMBER_PROFILES[s.profile]
  const align = s.align === "start" ? "justify-start" : s.align === "center" ? "justify-center" : "justify-end"
  const lift = s.lift ? { transform: `translateY(${-s.lift}px)` } : undefined

  if (phone) {
    // Sections that leave the phone screen to the lesson itself keep the page's own choice (usually hidden there)
    if (!EMBER_SECTIONS.find((x) => x.id === section)?.phone) return <div className={cn("flex", align, className)}>{fallback}</div>
    if (s.phoneMode === "off") return null
    const w = Math.round(((p.width.phone || p.width.wide * 0.7) * s.phoneScale) / 100)
    return (
      <div className={cn("flex", align, className)} style={lift}>
        {s.phoneMode === "2d" ? fallback : <EmberStill books={s.books} width={w} aspect={p.aspect} alt={label} />}
      </div>
    )
  }

  if (s.mode === "off") return null
  if (s.mode === "2d") return <div className={cn("flex", align, className)} style={lift}>{fallback}</div>
  const width = Math.round((p.width.wide * s.scale * (low && section === "welcome" ? 0.88 : 1)) / 100)
  const beh = s[audience]
  return (
    <div className={cn("flex", align, className)} style={lift}>
      <LittleEmber
        width={width}
        aspect={p.aspect}
        phone={false}
        profile={s.profile}
        intensity={beh.intensity}
        reactions={beh.reactions}
        books={s.books}
        angle={s.angle}
        restYaw={EMBER_GAZE[s.gaze].yaw}
        glowLevel={s.glow}
        label={label}
        // While she loads, and if 3D is off or fails: a still of the same fox, fitted to her box
        fallback={<EmberStill books={s.books} width={width} aspect={p.aspect} alt="" />}
      />
    </div>
  )
}
