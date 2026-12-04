"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { FoxActor, useFoxActor } from "@/components/brand/FoxActor"

/**
 * The fox on the route: it lies on its books on the arch of the current lesson, breathing, opening its eyes, and now and then
 * sits up to look round (FoxActor). When a new lesson has opened since the last visit (remembered on this
 * device), it wakes and leaps from the previous arch to the new one, landing in a ring of light — once the
 * new arch is on screen, and sits there. A tap wakes it. With «reduce motion» it simply lies there.
 */

type Pt = { x: number; y: number }

/** The fox is small here: the arches are 56 px wide (the fox on its books is 344 px at 1) */
const SCALE = 0.2

export function FoxHop({ currentId, ids, storeKey }: { currentId: string | null; ids: string[]; storeKey: string }) {
  const box = useRef<HTMLDivElement>(null)
  const actor = useFoxActor()
  const [pos, setPos] = useState<Pt | null>(null)
  const [jump, setJump] = useState<{ from: Pt; to: Pt } | null>(null)
  const busy = useRef(false)

  // The top middle of an arch, in the coordinates of the route
  const archTop = useCallback((id: string): Pt | null => {
    const root = box.current?.parentElement
    const el = root?.querySelector<HTMLElement>(`[data-portal="${CSS.escape(id)}"]`)
    if (!root || !el) return null
    const r = el.getBoundingClientRect()
    const o = root.getBoundingClientRect()
    return { x: r.left - o.left + r.width / 2, y: r.top - o.top + 3 }
  }, [])

  // Places the fox on its arch and keeps it there when the layout changes. The first time round it also
  // decides on a leap: when the current lesson is further on than where the fox lay last time on this device.
  useEffect(() => {
    const root = box.current?.parentElement
    if (!root || !currentId) return
    let first = true
    const ro = new ResizeObserver(() => {
      const to = archTop(currentId)
      if (!to) return
      if (first) {
        first = false
        let before: string | null = null
        try { before = localStorage.getItem(storeKey) } catch { /* storage unavailable */ }
        try { localStorage.setItem(storeKey, currentId) } catch { /* storage unavailable */ }
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        const at = ids.indexOf(currentId)
        const was = before ? ids.indexOf(before) : -1
        if (!reduce && was >= 0 && was < at) {
          // From the arch the fox lay on last time; a long way is shortened to the arch just before
          const from = archTop(at - was > 3 ? ids[at - 1] : ids[was])
          if (from) {
            // The fox waits on the old arch until the new one can be seen
            busy.current = true
            setPos(from)
            setJump({ from, to })
            return
          }
        }
      }
      if (!busy.current) setPos(to)
    })
    ro.observe(root)
    return () => ro.disconnect()
    // The list and the storage key are read when the current lesson changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId, archTop])

  // Starts the waiting leap once the landing arch is on screen
  useEffect(() => {
    if (!jump || !currentId) return
    const target = box.current?.parentElement?.querySelector(`[data-portal="${CSS.escape(currentId)}"]`)
    if (!target) return
    let timer = 0
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return
      io.disconnect()
      timer = window.setTimeout(async () => {
        setJump(null)
        await actor.leap([jump.from, jump.to])
        setPos(jump.to)
        busy.current = false
      }, 350)
    }, { threshold: 0.6 })
    io.observe(target)
    return () => { io.disconnect(); window.clearTimeout(timer) }
  }, [jump, currentId, actor])

  return (
    <div ref={box} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
      {pos && (
        <FoxActor
          actorRef={actor.ref}
          scale={SCALE}
          at={pos}
          className="pointer-events-auto cursor-pointer"
          onClick={() => { void actor.perk() }}
          title="Лисичка"
        />
      )}
    </div>
  )
}
