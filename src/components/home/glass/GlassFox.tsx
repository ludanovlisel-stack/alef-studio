"use client"

import { useEffect, useRef, useState } from "react"
import { LittleEmber } from "@/components/ember/LittleEmber"
import { useEmberSection } from "@/components/ember/EmberSlot"
import { useMediaQuery } from "@/components/shell/prefs"

/** Her frame: width / height (she sits at its foot, with room above for her head and ears) */
const ASPECT = 1.05

/**
 * Little Ember on the top book by the green door. The painted books are empty; the real model sits on them.
 * The box is placed in the scene's own coordinates (see .gj-fox), so she stays on the book at any width;
 * the 3D stage follows the box's size. A tap pets her (the existing «pet» answer of her profile).
 * Until the 3D model is ready (or wherever 3D is off) her still picture sits in the same place.
 */
export function GlassFox() {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const phone = useMediaQuery("(max-width: 767px)", false)
  // The teacher may choose the drawn fox for the home page («Управление Little Ember»)
  const section = useEmberSection("homepage")

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <div ref={box} className="gj-fox" style={{ aspectRatio: ASPECT }}>
      {width > 0 && (
        <LittleEmber
          width={width}
          aspect={ASPECT}
          phone={phone}
          profile="welcome"
          books={false}
          intensity="normal"
          force={section?.mode === "2d" ? "2d" : undefined}
          label="Лисичка Little Ember на книгах — погладить"
          fallback={
            // eslint-disable-next-line @next/next/no-img-element -- her still, the same size as the 3D frame
            <img src="/ember/stills/little-ember.v1.webp" alt="" width={width} height={Math.round(width / ASPECT)} className="h-full w-full object-contain object-bottom" />
          }
        />
      )}
    </div>
  )
}
