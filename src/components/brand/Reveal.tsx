"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

/**
 * A section that rises into place (around 300 ms) as it comes near the view. No scroll hijacking.
 * It starts a third of a screen before the section scrolls in, so a quick swipe never lands on a still-empty
 * section (the tester's note «при быстром листании сайт медленно прогружается», 16.12.2026). A section that is
 * already on screen by then (a fast swipe, a jump to an anchor) appears at once, with no rise.
 */
export function Reveal({ children, className, as: Tag = "div", delay = 0, id }: {
  children: React.ReactNode
  className?: string
  as?: "div" | "section"
  delay?: number
  id?: string
}) {
  const ref = useRef<HTMLElement>(null)
  const [shown, setShown] = useState(false)
  const [instant, setInstant] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      if (e.boundingClientRect.top < window.innerHeight * 0.9) setInstant(true)
      setShown(true)
      io.disconnect()
    }, { rootMargin: "0px 0px 35% 0px" })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <Tag
      ref={ref as React.Ref<HTMLDivElement>}
      id={id}
      className={cn(
        !instant && "motion-safe:transition-[opacity,transform] motion-safe:duration-300 motion-safe:ease-soft",
        shown ? "translate-y-0 opacity-100" : "motion-safe:translate-y-4 motion-safe:opacity-0",
        className,
      )}
      style={delay && !instant ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </Tag>
  )
}
