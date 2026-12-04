"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { PawPrint, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { useMediaQuery, usePref } from "@/components/shell/prefs"
import { FoxActor, useFoxActor } from "@/components/brand/FoxActor"

/**
 * The fox guide: the same fox in the cloak as on the maps (FoxActor), asleep on its books. It is never a
 * still picture: it breathes, opens its eyes every few seconds and now and then sits up to look round.
 * Reactions: awake and pet wake it up; success, complete, achievement and portal make it get up on its
 * books, crouch as if to spring and settle back; hint and curious make it open its eyes, with a soft glow.
 * Any part of the app can ask for a reaction: `foxReact("success")`.
 */

export type FoxState = "idle" | "awake" | "curious" | "pet" | "success" | "hint" | "complete" | "achievement" | "portal" | "loading"

const HIDDEN_KEY = "lx-fox-hidden"
/** The fox on its books is 344 × 144 px in the original frames; it is never blown up much past that */
const NATIVE_W = 350
const NATIVE_H = 146

export function foxReact(state: FoxState) {
  window.dispatchEvent(new CustomEvent<FoxState>("lx-fox", { detail: state }))
}

export function FoxCompanion({
  className, width = 300, hideable = true, label = "Лисичка-проводник",
}: {
  className?: string
  width?: number
  /** Kept for the callers; the frames are small and load at once */
  priority?: boolean
  /** Shows the small «скрыть» control; the choice is remembered */
  hideable?: boolean
  label?: string
}) {
  const [glow, setGlow] = useState(false)
  const [hiddenPref, setHiddenPref] = usePref<"0" | "1">(HIDDEN_KEY, "0")
  const hidden = hideable && hiddenPref === "1"
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)", false)
  const actor = useFoxActor({ alive: !hidden })
  const glowTimer = useRef<number | null>(null)
  const scale = Math.min(1.15, width / NATIVE_W)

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

  const hide = (v: boolean) => setHiddenPref(v ? "1" : "0")

  if (hidden) {
    return (
      <button
        type="button"
        onClick={() => hide(false)}
        className={cn("lx-btn-ghost inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs", className?.includes("absolute") || className?.includes("fixed") ? className : undefined)}
        aria-label="Показать лисичку"
        data-paw="off"
      >
        <PawPrint className="h-3.5 w-3.5" strokeWidth={1.75} /> Лисичка
      </button>
    )
  }

  const w = NATIVE_W * scale
  const h = NATIVE_H * scale
  return (
    <div className={cn("group relative select-none", className)} style={{ width: w }}>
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
        <FoxActor actorRef={actor.ref} scale={scale} at={{ x: 224 * scale, y: 143 * scale }} />
      </button>
      {hideable && (
        <button
          type="button"
          data-paw="off"
          onClick={() => hide(true)}
          aria-label="Скрыть лисичку"
          className="absolute -top-1 end-[6%] flex h-7 w-7 items-center justify-center rounded-full border border-[var(--lx-border)] bg-[rgba(6,46,50,0.7)] text-lx-muted opacity-0 transition-opacity hover:text-lx-text focus-visible:opacity-100 group-hover:opacity-100"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}
