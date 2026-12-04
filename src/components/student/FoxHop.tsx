"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { PawPrint } from "lucide-react"

/**
 * The fox on the route: it sits on the arch of the current lesson. When a new lesson has opened since the
 * last visit (remembered on this device), it leaps from the previous arch to the new one and leaves paw
 * prints where it lands. A tap on the fox makes it hop in place. With «reduce motion» it simply sits there.
 *
 * The kit's fox art only has the sleeping pose, so the hop uses a drawn silhouette in the fox's own colours.
 */

const FOX_W = 46
const FOX_H = 40
const LEAP_MS = 1150

type Pt = { x: number; y: number }

export function FoxHop({ currentId, ids, storeKey }: { currentId: string | null; ids: string[]; storeKey: string }) {
  const box = useRef<HTMLDivElement>(null)
  const fox = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<Pt | null>(null)
  const [pose, setPose] = useState<"sit" | "leap">("sit")
  const [prints, setPrints] = useState<{ id: number; x: number; y: number }[]>([])
  const busy = useRef(false)

  // The top middle of an arch, in the coordinates of the route
  const archTop = useCallback((id: string): Pt | null => {
    const root = box.current?.parentElement
    const el = root?.querySelector<HTMLElement>(`[data-portal="${CSS.escape(id)}"]`)
    if (!root || !el) return null
    const r = el.getBoundingClientRect()
    const o = root.getBoundingClientRect()
    return { x: r.left - o.left + r.width / 2, y: r.top - o.top + 2 }
  }, [])

  const stamp = useCallback((p: Pt) => {
    const id = Date.now()
    setPrints((list) => [...list, { id, x: p.x - 9, y: p.y + 1 }, { id: id + 1, x: p.x + 5, y: p.y - 1 }])
    window.setTimeout(() => setPrints((list) => list.filter((q) => q.id !== id && q.id !== id + 1)), 1600)
  }, [])

  // A leap waiting for its landing arch to come into view
  const [jump, setJump] = useState<{ from: Pt; to: Pt } | null>(null)

  const leap = useCallback((from: Pt, to: Pt) => {
    const el = fox.current
    if (!el) { busy.current = false; return }
    busy.current = true
    // Onto the new arch at once, so the flight below (drawn from there) starts on the old one
    el.style.left = `${to.x - FOX_W / 2}px`
    el.style.top = `${to.y - FOX_H + 3}px`
    setPos(to)
    setPose("leap")
    // A curve that swings out to the side of the trail and lands on the next arch
    const side = to.x >= from.x ? 1 : -1
    const ctrl: Pt = { x: (from.x + to.x) / 2 + side * 70, y: Math.min(from.y, to.y) - 46 }
    const steps = 14
    const frames: Keyframe[] = []
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const x = (1 - t) ** 2 * from.x + 2 * (1 - t) * t * ctrl.x + t ** 2 * to.x
      const y = (1 - t) ** 2 * from.y + 2 * (1 - t) * t * ctrl.y + t ** 2 * to.y
      const dx = 2 * (1 - t) * (ctrl.x - from.x) + 2 * t * (to.x - ctrl.x)
      const dy = 2 * (1 - t) * (ctrl.y - from.y) + 2 * t * (to.y - ctrl.y)
      const flip = dx < 0 ? -1 : 1
      const tilt = Math.max(-55, Math.min(55, (Math.atan2(dy, Math.abs(dx) + 1) * 180) / Math.PI))
      frames.push({
        transform: `translate(${x - to.x}px, ${y - to.y}px) scaleX(${flip}) rotate(${tilt}deg)`,
        offset: t,
      })
    }
    stamp(from)
    const anim = el.animate(frames, { duration: LEAP_MS, easing: "cubic-bezier(.35,.05,.45,1)" })
    anim.onfinish = () => {
      setPose("sit")
      stamp(to)
      el.animate(
        [{ transform: "scale(1.12, .82)" }, { transform: "scale(.96, 1.06)" }, { transform: "none" }],
        { duration: 320, easing: "ease-out" },
      )
      busy.current = false
    }
  }, [stamp])

  // Places the fox on its arch and keeps it there when the layout changes. The first time round it also
  // decides on a leap: when the current lesson is further on than where the fox sat last time on this device.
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
          // From the arch the fox sat on last time; a long way is shortened to the arch just before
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
      timer = window.setTimeout(() => { setJump(null); leap(jump.from, jump.to) }, 350)
    }, { threshold: 0.6 })
    io.observe(target)
    return () => { io.disconnect(); window.clearTimeout(timer) }
  }, [jump, currentId, leap])

  function hopInPlace() {
    const el = fox.current
    if (!el || busy.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    busy.current = true
    const anim = el.animate(
      [
        { transform: "none" },
        { transform: "translateY(2px) scale(1.1, .86)", offset: 0.15 },
        { transform: "translateY(-26px) scale(.95, 1.06)", offset: 0.5 },
        { transform: "translateY(2px) scale(1.1, .86)", offset: 0.85 },
        { transform: "none" },
      ],
      { duration: 620, easing: "ease-in-out" },
    )
    anim.onfinish = () => { busy.current = false }
  }

  return (
    <div ref={box} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
      {prints.map((p) => (
        <PawPrint
          key={p.id}
          className="absolute h-3 w-3 fill-[#fff0cd] text-[#fff0cd] drop-shadow-[0_0_6px_rgba(255,240,205,0.8)] [animation:lx-print_1.6s_ease-out_forwards]"
          style={{ left: p.x, top: p.y }}
        />
      ))}
      {pos && (
        <div
          ref={fox}
          className="pointer-events-auto absolute cursor-pointer drop-shadow-[0_6px_10px_rgba(2,16,19,0.55)]"
          style={{ left: pos.x - FOX_W / 2, top: pos.y - FOX_H + 3, width: FOX_W, height: FOX_H, transformOrigin: "50% 100%" }}
          onClick={hopInPlace}
          title="Лисичка"
        >
          {pose === "sit" ? <FoxSitting /> : <FoxLeaping />}
        </div>
      )}
    </div>
  )
}

const FUR = "url(#lx-fox-fur)"

function Defs() {
  return (
    <defs>
      <linearGradient id="lx-fox-fur" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f08a3c" />
        <stop offset="1" stopColor="#b9531f" />
      </linearGradient>
    </defs>
  )
}

/** Sitting, facing right, the tail curled round the paws */
function FoxSitting() {
  return (
    <svg viewBox="0 0 46 40" className="h-full w-full">
      <Defs />
      {/* tail */}
      <path d="M17 39 C6 39 2 33 4 27 C6 22 12 22 13 27 C14 31 12 34 18 35 Z" fill={FUR} />
      <path d="M4.3 28.5 C5.5 23.5 11 23 12.6 26.6 C9.5 25.4 6.5 26.3 4.3 28.5 Z" fill="#fff5e5" />
      {/* body */}
      <path d="M14 39 C12 31 15 22 22 19 C28 17 32 22 32 29 L33 39 Z" fill={FUR} />
      {/* chest */}
      <path d="M26 22 C30 23 31.5 28 30.5 33 C28 31 26 27 26 22 Z" fill="#fff5e5" />
      {/* front leg and paw */}
      <path d="M27.5 31 L30.5 31 L31 38.2 L33.6 38.4 L33.6 39.6 L27.8 39.6 Z" fill="#7a3414" />
      {/* head */}
      <path d="M21 20 C20 14 23 9.5 28 9 L29 2.5 L32.6 8.6 L35.2 3.2 L36.6 10.4 C39 12 41 13.6 44.5 14.8 C43.6 16.8 41 17.6 38 18 C35 20.4 30 22.8 25 22.2 Z" fill={FUR} />
      <path d="M31 17.6 C34.5 18.2 38 17.8 44.5 14.8 C43.6 17 40.6 18.6 37.6 19.4 C35 20.8 32.6 20.4 31 17.6 Z" fill="#fff5e5" />
      <path d="M30 4.6 L32.4 9.4 L30.4 10 Z" fill="#3a1608" />
      <circle cx="44.4" cy="15" r="1.1" fill="#1d0b04" />
      <path d="M35.4 12.4 C36.2 11.6 37.4 11.6 38 12.4" stroke="#1d0b04" strokeWidth="1" fill="none" strokeLinecap="round" />
    </svg>
  )
}

/** In the air, stretched out, facing right */
function FoxLeaping() {
  return (
    <svg viewBox="0 0 46 40" className="h-full w-full overflow-visible">
      <Defs />
      {/* tail streaming behind */}
      <path d="M13 21 C7 19 2 21 -6 17 C-2 23 4 26 13 25 Z" fill={FUR} />
      <path d="M-6 17 C-3.5 19.8 -0.5 21.4 2.6 22 C0.4 19.6 -2.6 18.2 -6 17 Z" fill="#fff5e5" />
      {/* hind legs pushed back */}
      <path d="M15 25 L8 31 L6.4 30.2 L12.6 23 Z" fill="#7a3414" />
      {/* body */}
      <path d="M11 22 C14 16.5 24 15 31 17 C35 18 36.5 21.4 34 24.6 C28 28 17 28.4 11 22 Z" fill={FUR} />
      <path d="M22 25.8 C26.5 26 30.5 25.4 34 23.6 C33 26.2 29 28 24.4 27.8 Z" fill="#fff5e5" />
      {/* front legs reaching forward */}
      <path d="M31 22.6 L40 27.4 L39.2 29 L29.6 25 Z" fill="#7a3414" />
      {/* head */}
      <path d="M30 18.4 C30.6 14 33.6 11.6 37 11.4 L37 6.6 L40 10.6 L42.2 7 L42.8 12 C44.4 13.4 45.6 14.6 47.6 15.6 C46.4 17.6 43.4 18.6 40.6 18.6 C37.8 20.6 33.2 21 30 18.4 Z" fill={FUR} />
      <path d="M38 17.6 C41 18 44 17.6 47.6 15.6 C46.6 17.8 43.8 19.2 41 19.4 C39.6 19.8 38.6 19 38 17.6 Z" fill="#fff5e5" />
      <circle cx="47.4" cy="15.7" r="0.9" fill="#1d0b04" />
      <path d="M40.6 13.6 C41.4 13 42.4 13 43 13.6" stroke="#1d0b04" strokeWidth="0.9" fill="none" strokeLinecap="round" />
    </svg>
  )
}
