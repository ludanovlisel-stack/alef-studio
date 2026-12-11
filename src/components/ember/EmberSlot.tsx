"use client"

import { useEffect, useState, type ReactNode } from "react"
import { cn } from "@/lib/utils"
import { useMediaQuery } from "@/components/shell/prefs"
import { EMBER_SECTION_DEFAULTS, type EmberSection, type EmberSectionId } from "@/lib/ember-settings"
import { FoxCompanion } from "@/components/brand/FoxCompanion"
import { LittleEmber } from "./LittleEmber"
import { EMBER_PROFILES } from "./profiles"

// The teacher's settings, fetched once per page (every fox on the page shares the answer)
let settingsPromise: Promise<Record<EmberSectionId, EmberSection> | null> | null = null
function loadSections() {
  settingsPromise ??= fetch("/api/ember/settings")
    .then((r) => (r.ok ? r.json() : null))
    .then((j: { sections?: Record<EmberSectionId, EmberSection> } | null) => j?.sections ?? null)
    .catch(() => null)
  return settingsPromise
}

/** This section's settings: the teacher's, or the defaults if they cannot be read; null for a moment while loading */
export function useEmberSection(id: EmberSectionId, given?: EmberSection): EmberSection | null {
  const [s, setS] = useState<EmberSection | null>(given ?? null)
  useEffect(() => {
    if (given) return
    let alive = true
    // Never keep a page waiting: after a short while the defaults are used
    const t = window.setTimeout(() => { if (alive) setS((v) => v ?? EMBER_SECTION_DEFAULTS[id]) }, 1500)
    void loadSections().then((all) => { if (alive) setS(all?.[id] ?? EMBER_SECTION_DEFAULTS[id]) })
    return () => { alive = false; window.clearTimeout(t) }
  }, [id, given])
  return given ?? s
}

/**
 * Little Ember in one place of the platform: 3D, the 2D fox, or nothing, as the teacher set it for the section
 * («Управление Little Ember»). The 2D fox the page had before is the fallback wherever 3D is not a good idea.
 */
export function EmberSlot({
  section, fallback, className, label = "Лисичка Little Ember", settings, phone: phoneView,
}: {
  section: Exclude<EmberSectionId, "homepage">
  /** The 2D fox the page had, shown as it was where the teacher chose 2D (and on phones where the profile has no 3D) */
  fallback: ReactNode
  className?: string
  label?: string
  /** Settings to use instead of the saved ones (the teacher's preview) */
  settings?: EmberSection
  /** The teacher's preview: show it as on a phone (or a computer) whatever the screen */
  phone?: boolean
}) {
  const s = useEmberSection(section, settings)
  const narrow = !useMediaQuery("(min-width: 768px)", true)
  const phone = phoneView ?? narrow
  if (!s) return <div className={className} aria-hidden="true" />
  if (s.mode === "off") return null
  const p = EMBER_PROFILES[s.profile]
  const base = phone ? p.width.phone : p.width.wide
  if (s.mode === "2d" || base === 0) return <div className={cn("flex", className)}>{fallback}</div>
  const width = Math.round((base * s.scale) / 100)
  return (
    <div className={cn("flex", s.align === "start" ? "justify-start" : s.align === "center" ? "justify-center" : "justify-end", className)}>
      <LittleEmber
        width={width}
        aspect={p.aspect}
        phone={phone}
        profile={s.profile}
        intensity={s.intensity}
        reactions={s.reactions}
        label={label}
        // While she loads, and if 3D fails: the same drawn fox, fitted to her box (never sticking out of it)
        fallback={<FoxCompanion width={width} label={label} />}
      />
    </div>
  )
}
