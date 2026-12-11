"use client"

import { useEffect, useRef, useState } from "react"
import { LittleEmber } from "@/components/ember/LittleEmber"
import { useEmberSection } from "@/components/ember/EmberSlot"
import { useMediaQuery } from "@/components/shell/prefs"

/** Her frame on the island: the painted fox's own place, 280 × 352 picture pixels */
const ASPECT = 280 / 352

/**
 * Little Ember on the old books by the bookshop door: the existing 3D model, its loader and its «pet» answer.
 * The box sits in the island's own coordinates (see .jw-fox), so she stays on the top book at any width.
 * Until the 3D model is ready (or where 3D is off, or the teacher chose the drawn fox) the painted fox
 * of the approved picture sits there, cut out exactly to the same box.
 */
export function WorldFox() {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const phone = useMediaQuery("(max-width: 767px)", false)
  const section = useEmberSection("homepage")

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const still = (
    // eslint-disable-next-line @next/next/no-img-element -- the painted fox, cut to her box
    <img src="/world/fox-still.webp" alt="" width={280} height={352} className="h-full w-full" draggable={false} />
  )

  return (
    <div ref={box} className="jw-fox">
      {width > 0 ? (
        <LittleEmber
          width={width}
          aspect={ASPECT}
          phone={phone}
          profile="welcome"
          books={false}
          intensity="normal"
          force={section?.mode === "2d" ? "2d" : undefined}
          label="Лисичка Little Ember на книгах — погладить"
          fallback={still}
        />
      ) : (
        still
      )}
    </div>
  )
}
