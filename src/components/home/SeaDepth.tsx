"use client"

import { useEffect } from "react"

/**
 * A gentle parallax for the sea below the first screen: every element with data-sea-depth drifts a little
 * against the scroll (depth × its distance from the middle of the screen); the water texture (data-sea-drift)
 * slides slowly with the sea. Transforms only, one rAF per scroll; nothing moves with prefers-reduced-motion.
 */
export function SeaDepth() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)")
    if (reduce.matches) return
    const items = Array.from(document.querySelectorAll<HTMLElement>("[data-sea-depth]"))
    // the water itself: it slides slowly with the scroll of the sea it lies in
    const water = Array.from(document.querySelectorAll<HTMLElement>("[data-sea-drift]"))
    if (!items.length && !water.length) return
    let frame = 0
    const apply = () => {
      frame = 0
      const mid = window.innerHeight / 2
      for (const el of water) {
        const top = el.parentElement?.getBoundingClientRect().top ?? 0
        const next = Math.max(-150, Math.min(150, -top * Number(el.dataset.seaDrift)))
        el.style.transform = `translate3d(0, ${next.toFixed(1)}px, 0)`
      }
      for (const el of items) {
        const r = el.getBoundingClientRect()
        if (r.bottom < -400 || r.top > window.innerHeight + 400) continue
        // measure from where the element would be without its own shift
        const shift = Number(el.dataset.shift || 0)
        const centre = r.top - shift + r.height / 2
        const d = Number(el.dataset.seaDepth)
        const next = Math.max(-90, Math.min(90, (centre - mid) * d))
        el.dataset.shift = String(next)
        el.style.transform = `translate3d(0, ${next.toFixed(1)}px, 0)`
      }
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(apply)
    }
    apply()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll, { passive: true })
    return () => {
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
      if (frame) cancelAnimationFrame(frame)
      for (const el of [...items, ...water]) el.style.transform = ""
    }
  }, [])
  return null
}
