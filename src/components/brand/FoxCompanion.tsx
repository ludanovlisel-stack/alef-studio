"use client"

import Image from "next/image"
import { useCallback, useEffect, useRef, useState } from "react"
import { PawPrint, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { useMediaQuery, usePref } from "@/components/shell/prefs"

/**
 * The fox guide. The kit has one still pose (asleep on the books) and one real 9-frame animation
 * (waking up and settling back, 1.62 s), so: idle is the still pose; awake, pet, success, complete and
 * achievement play that animation once; hint and curious get a soft glow. Nothing else is faked —
 * no eye tracking, no warping of the picture. Reactions last under two seconds, then idle again.
 * Any part of the app can ask for a reaction: `foxReact("success")`.
 */

export type FoxState = "idle" | "awake" | "curious" | "pet" | "success" | "hint" | "complete" | "achievement" | "portal" | "loading"

const WAKE_MS = 1620
const PLAYS: FoxState[] = ["awake", "pet", "success", "complete", "achievement", "portal"]
const PRIORITY: Partial<Record<FoxState, number>> = { complete: 3, achievement: 3, success: 2, hint: 2, pet: 1, awake: 1, portal: 1, curious: 0 }
const HIDDEN_KEY = "lx-fox-hidden"

export function foxReact(state: FoxState) {
  window.dispatchEvent(new CustomEvent<FoxState>("lx-fox", { detail: state }))
}

export function FoxCompanion({
  className, width = 300, priority = false, hideable = true, label = "Лисичка-проводник",
}: {
  className?: string
  width?: number
  priority?: boolean
  /** Shows the small «скрыть» control; the choice is remembered */
  hideable?: boolean
  label?: string
}) {
  const [state, setState] = useState<FoxState>("idle")
  const [play, setPlay] = useState(0)
  const [hiddenPref, setHiddenPref] = usePref<"0" | "1">(HIDDEN_KEY, "0")
  const hidden = hideable && hiddenPref === "1"
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)", false)
  const timer = useRef<number | null>(null)
  const current = useRef<FoxState>("idle")
  const reduce = useRef(false)
  const preloaded = useRef(false)
  useEffect(() => { reduce.current = reduceMotion }, [reduceMotion])
  const height = Math.round((width * 246) / 724)

  const react = useCallback((next: FoxState) => {
    const busy = current.current !== "idle"
    if (busy && (PRIORITY[next] ?? 0) < (PRIORITY[current.current] ?? 0)) return
    if (timer.current) window.clearTimeout(timer.current)
    current.current = next
    setState(next)
    const animated = PLAYS.includes(next) && !reduce.current
    if (animated) setPlay((n) => n + 1)
    timer.current = window.setTimeout(() => { current.current = "idle"; setState("idle") }, animated ? WAKE_MS : 1200)
  }, [])

  useEffect(() => {
    const on = (e: Event) => react((e as CustomEvent<FoxState>).detail)
    window.addEventListener("lx-fox", on)
    return () => {
      window.removeEventListener("lx-fox", on)
      if (timer.current) window.clearTimeout(timer.current)
    }
  }, [react])

  const hide = (v: boolean) => setHiddenPref(v ? "1" : "0")
  // The animation is fetched before the first touch, so the reaction starts at once
  function preload() {
    if (preloaded.current || reduce.current) return
    preloaded.current = true
    for (let i = 0; i < 3; i++) { const img = new window.Image(); img.src = `/brand/fox-wake.webp?p=${i}` }
  }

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

  const playing = PLAYS.includes(state) && !reduceMotion
  const glow = state === "hint" || state === "curious" || state === "loading" || (PLAYS.includes(state) && reduceMotion)

  return (
    <div className={cn("group relative select-none", className)} style={{ width }}>
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-[8%] bottom-[2%] top-[18%] rounded-[50%] bg-[radial-gradient(closest-side,rgba(255,214,160,0.45),rgba(223,189,145,0.12)_55%,transparent)] transition-opacity duration-500",
          glow ? "opacity-100" : "opacity-40",
        )}
      />
      <button
        type="button"
        data-paw="off"
        onClick={() => react("pet")}
        onPointerEnter={(e) => { preload(); if (e.pointerType === "mouse") react("curious") }}
        onFocus={preload}
        aria-label={`${label}: погладить`}
        className="relative block w-full rounded-[40%] focus-visible:outline-offset-4"
      >
        <Image
          src={playing ? `/brand/fox-wake.webp?p=${play % 3}` : "/brand/fox-idle.webp"}
          alt=""
          width={width}
          height={height}
          priority={priority}
          unoptimized
          draggable={false}
          className="h-auto w-full drop-shadow-[0_14px_24px_rgba(0,18,22,0.55)]"
        />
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
