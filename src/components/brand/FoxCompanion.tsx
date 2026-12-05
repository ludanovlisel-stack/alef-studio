"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { useMediaQuery } from "@/components/shell/prefs"
import { FoxActor, useFoxActor } from "@/components/brand/FoxActor"

/**
 * The fox guide: the same fox in the cloak as on the maps (FoxActor), asleep on its books. It is never a
 * still picture: it breathes, opens its eyes every few seconds and now and then sits up to look round.
 * Reactions: awake and pet wake it up; success, complete, achievement and portal make it get up on its
 * books, crouch as if to spring and settle back; hint and curious make it open its eyes, with a soft glow.
 * It is always there (there is no «hide» control).
 * Any part of the app can ask for a reaction: `foxReact("success")`.
 */

export type FoxState = "idle" | "awake" | "curious" | "pet" | "success" | "hint" | "complete" | "achievement" | "portal" | "loading"

/** The fox asleep on its books is 358 × 167 px at scale 1; it is never blown up much past that */
const NATIVE_W = 362
const NATIVE_H = 170

export function foxReact(state: FoxState) {
  window.dispatchEvent(new CustomEvent<FoxState>("lx-fox", { detail: state }))
}

export function FoxCompanion({
  className, width = 300, label = "Лисичка-проводник",
}: {
  className?: string
  width?: number
  /** Kept for the callers; the frames are small and load at once */
  priority?: boolean
  label?: string
}) {
  const [glow, setGlow] = useState(false)
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)", false)
  const actor = useFoxActor()
  const glowTimer = useRef<number | null>(null)
  // The frames are drawn at about twice the native size, so up to 1.6 stays sharp (only the home page goes past 1.15)
  const scale = Math.min(1.6, width / NATIVE_W)

  const react = useCallback((next: FoxState) => {
    if (next === "hint" || next === "curious" || next === "loading" || reduceMotion) {
      setGlow(true)
      if (glowTimer.current) window.clearTimeout(glowTimer.current)
      glowTimer.current = window.setTimeout(() => setGlow(false), 1400)
    }
    if (next === "awake" || next === "pet") void actor.perk()
    else if (next === "success" || next === "complete" || next === "achievement" || next === "portal") void actor.cheer()
    else if (next === "hint" || next === "curious") void actor.peek()
  }, [actor, reduceMotion])

  useEffect(() => {
    const on = (e: Event) => react((e as CustomEvent<FoxState>).detail)
    window.addEventListener("lx-fox", on)
    return () => {
      window.removeEventListener("lx-fox", on)
      if (glowTimer.current) window.clearTimeout(glowTimer.current)
    }
  }, [react])

  const w = NATIVE_W * scale
  const h = NATIVE_H * scale
  return (
    <div className={cn("relative select-none", className)} style={{ width: w }}>
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-[4%] -top-[20%] bottom-0 rounded-[50%] bg-[radial-gradient(closest-side,rgba(255,214,160,0.45),rgba(223,189,145,0.12)_55%,transparent)] transition-opacity duration-500",
          glow ? "opacity-100" : "opacity-40",
        )}
      />
      <button
        type="button"
        data-paw="off"
        onClick={() => react("pet")}
        onPointerEnter={(e) => { if (e.pointerType === "mouse") react("curious") }}
        aria-label={`${label}: погладить`}
        className="relative block rounded-[40%] focus-visible:outline-offset-4"
        style={{ width: w, height: h }}
      >
        <FoxActor actorRef={actor.ref} scale={scale} at={{ x: 244 * scale, y: 165 * scale }} />
      </button>
    </div>
  )
}
