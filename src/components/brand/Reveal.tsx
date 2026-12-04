"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

/** A section that rises into place (around 400 ms) the first time it enters the view. No scroll hijacking. */
export function Reveal({ children, className, as: Tag = "div", delay = 0, id }: {
  children: React.ReactNode
  className?: string
  as?: "div" | "section"
  delay?: number
  id?: string
}) {
  const ref = useRef<HTMLElement>(null)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setShown(true); io.disconnect() }
    }, { rootMargin: "0px 0px -8% 0px" })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <Tag
      ref={ref as React.Ref<HTMLDivElement>}
      id={id}
      className={cn(
        "motion-safe:transition-[opacity,transform] motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.22,0.61,0.36,1)]",
        shown ? "translate-y-0 opacity-100" : "motion-safe:translate-y-4 motion-safe:opacity-0",
        className,
      )}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </Tag>
  )
}
