"use client"

import { useCallback, useEffect, useMemo, useRef } from "react"

/**
 * The fox in the cloak, played from the twelve frames of the teacher's animation (keyed off the green
 * screen, lined up so the books stand still while the camera of the original moves, cleaned of the gif's
 * grain and stored at twice the size, so it stays crisp on sharp screens): asleep on its
 * books → waking → looking up → getting up → standing → crouching → leaping → landing → sitting.
 * Consecutive frames dissolve into each other, so it moves as one character, never a swapped picture.
 *
 * At rest it lies on its books, breathing; every few seconds it opens its eyes, and now and then wakes,
 * sits up and looks round, then settles back. It can leap along an arc to another spot: it gets up, pushes
 * off, flies, lands in a ring of light and sits there (the books it left melt away).
 *
 * The parent places it by a spot (`at`): the bottom middle of the books, or of the sitting fox.
 * `useFoxActor` drives it. With «reduce motion» it lies still and simply appears at the new spot.
 */

type Pt = { x: number; y: number }
type Box = { x: number; y: number; w: number; h: number }

/** Frames 0–11 in the books' world (origin: bottom middle of the books), native pixels */
const FRAMES: Box[] = [
  { x: -222.5, y: -141.5, w: 346, h: 145 },
  { x: -221.5, y: -161.5, w: 345, h: 165 },
  { x: -222.5, y: -172.5, w: 346, h: 176 },
  { x: -218.5, y: -195.5, w: 343, h: 199 },
  { x: -219.5, y: -231.5, w: 344, h: 235 },
  { x: -199.5, y: -239.5, w: 351, h: 242 },
  { x: -178.5, y: -194.5, w: 347, h: 197 },
  { x: -136, y: -245, w: 365, h: 165 },
  { x: -104, y: -194, w: 334, h: 176 },
  { x: -77, y: -156, w: 333, h: 159 },
  { x: -31, y: -203, w: 270, h: 210 },
  { x: -2, y: -244, w: 220, h: 250 },
]
const BOOKS: Box = { x: -122, y: -59, w: 245, h: 61 }
/** Where the sitting fox (frames 9–11) stands, in the books' world */
const SIT: Pt = { x: 108, y: 4 }
/** The middle of the fox's body: crouching on the books (6) and crouching on the ground (9) */
const C6: Pt = { x: 0, y: -125 }
const C9: Pt = { x: 89, y: -77 }

/** Each frame is drawn from its own anchor: the books (0–6), its middle in flight (7–8), its feet sitting (9–11) */
function anchorOf(i: number): Pt {
  if (i <= 6) return { x: 0, y: 0 }
  if (i >= 9) return SIT
  const f = FRAMES[i]
  return { x: f.x + f.w / 2, y: f.y + f.h / 2 }
}

/** Waking and getting up before the first push-off, and the pause on each island in between */
export const FOX_WAKE_MS = 1400
const STOPOVER_MS = 520
const flightMs = (from: Pt, to: Pt) => Math.max(950, Math.min(1500, 700 + Math.hypot(to.x - from.x, to.y - from.y) * 1.2))

/** When each flight of a leap through these spots starts and how long it lasts */
export function foxTimeline(spots: Pt[]): { start: number; ms: number }[] {
  const out: { start: number; ms: number }[] = []
  let t = FOX_WAKE_MS
  for (let i = 1; i < spots.length; i++) { const ms = flightMs(spots[i - 1], spots[i]); out.push({ start: t, ms }); t += ms + STOPOVER_MS }
  return out
}

export function FoxActor({
  actorRef, scale, at, className, onClick, title, label,
}: {
  actorRef: React.RefObject<HTMLDivElement | null>
  /** Size against the original frames (the fox on its books is 344 px wide at 1) */
  scale: number
  /** The spot, in the parent's coordinates */
  at: Pt
  className?: string
  onClick?: () => void
  title?: string
  label?: string
}) {
  const shadow = "drop-shadow-[0_6px_8px_rgba(0,18,22,0.5)]"
  return (
    <div
      ref={actorRef}
      data-scale={scale}
      className={className}
      style={{ position: "absolute", left: at.x, top: at.y, width: 0, height: 0 }}
      onClick={onClick}
      title={title}
      role={onClick ? "button" : undefined}
      data-paw="off"
      aria-label={onClick ? label ?? title : undefined}
    >
      {/* the books left behind when it leaps */}
      <div data-fox-books className="absolute left-0 top-0 opacity-0" style={{ transformOrigin: "0 0" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/fox-hop/books.webp" alt="" draggable={false}
          className={`absolute max-w-none select-none ${shadow}`}
          style={{ left: BOOKS.x * scale, top: BOOKS.y * scale, width: BOOKS.w * scale, height: BOOKS.h * scale }}
        />
      </div>
      <div data-fox-mover className="absolute left-0 top-0">
        {/* the ring that flares under the paws on landing */}
        <span
          data-fox-ring
          aria-hidden="true"
          className="pointer-events-none absolute rounded-[50%] border-2 border-[#ffd27a] opacity-0 shadow-[0_0_14px_4px_rgba(255,196,96,0.65),inset_0_0_10px_rgba(255,214,140,0.6)]"
          style={{ width: 300 * scale, height: 64 * scale, left: -150 * scale, top: -32 * scale }}
        />
        <div data-fox-body className="absolute left-0 top-0" style={{ transformOrigin: "0 0" }}>
          <div data-fox-breath className="absolute left-0 top-0 motion-safe:[animation:lx-fox-breath_3.6s_ease-in-out_infinite]" style={{ transformOrigin: "0 0" }}>
            {FRAMES.map((f, i) => {
              const a = anchorOf(i)
              return (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={i}
                  data-fox-frame={i}
                  src={`/brand/fox-hop/f${i}.webp`}
                  alt=""
                  draggable={false}
                  className={`absolute max-w-none select-none ${shadow}`}
                  style={{ left: (f.x - a.x) * scale, top: (f.y - a.y) * scale, width: f.w * scale, height: f.h * scale, opacity: i === 0 ? 1 : 0 }}
                />
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms))
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

type Step = [frame: number, holdMs: number]

/** Drives a FoxActor: its life while it waits, short scenes, and leaps from spot to spot */
export function useFoxActor({ alive = true }: { alive?: boolean } = {}) {
  const ref = useRef<HTMLDivElement>(null)
  const busy = useRef(false)
  const frame = useRef(0)
  const layer = useRef(1)

  /** Shows a frame, dissolving the one before into it */
  const show = useCallback((i: number, fade = 150) => {
    const el = ref.current
    if (!el || i === frame.current) return
    const imgs = el.querySelectorAll<HTMLImageElement>("[data-fox-frame]")
    const prev = frame.current
    frame.current = i
    imgs.forEach((img, k) => {
      if (k === i) {
        img.style.zIndex = String(++layer.current)
        img.style.transition = fade ? `opacity ${fade}ms ease-out` : "none"
        img.style.opacity = "1"
      } else if (k === prev) {
        img.style.transition = fade ? `opacity ${fade}ms ease-in ${Math.round(fade * 0.45)}ms` : "none"
        img.style.opacity = "0"
      } else if (img.style.opacity !== "0") {
        img.style.transition = fade ? `opacity ${fade}ms ease-in` : "none"
        img.style.opacity = "0"
      }
    })
  }, [])

  const play = useCallback(async (steps: Step[], fade = 150) => {
    for (const [i, ms] of steps) { show(i, fade); await wait(ms) }
  }, [show])

  /** A short scene while it waits; ignored while another one runs */
  const scene = useCallback(async (steps: Step[]) => {
    if (busy.current || reduced()) return
    busy.current = true
    await play(steps)
    busy.current = false
  }, [play])

  /** Wakes, sits up and looks round, then settles back (or, sitting, crouches playfully and sits up again) */
  const perk = useCallback(() => scene(frame.current >= 9
    ? [[10, 260], [9, 420], [10, 260], [11, 0]]
    : [[1, 220], [2, 260], [3, 900], [4, 1500], [3, 260], [2, 240], [1, 260], [0, 0]],
  ), [scene])

  /** Opens its eyes, looks up for a moment and dozes off again */
  const peek = useCallback(() => scene(frame.current >= 9
    ? [[10, 900], [11, 0]]
    : [[1, 700 + Math.random() * 900], [0, 0]],
  ), [scene])

  /** Gets up on its books, crouches as if to spring, and settles back: for a success */
  const cheer = useCallback(() => scene(frame.current >= 9
    ? [[10, 200], [9, 260], [10, 200], [11, 0]]
    : [[1, 140], [2, 160], [3, 180], [4, 200], [5, 360], [6, 300], [5, 380], [4, 240], [3, 240], [2, 220], [1, 240], [0, 0]],
  ), [scene])

  // Its life while it waits: eyes open now and then, and sometimes it gets up to look round
  useEffect(() => {
    if (!alive || reduced()) return
    let stop = false
    let t = 0
    const tick = async () => {
      if (stop) return
      if (!busy.current && !document.hidden) await (Math.random() < 0.28 ? perk() : peek())
      t = window.setTimeout(tick, 2600 + Math.random() * 2600)
    }
    t = window.setTimeout(tick, 1800 + Math.random() * 1600)
    return () => { stop = true; window.clearTimeout(t) }
  }, [alive, perk, peek])

  /**
   * Gets up and leaps through the given spots, landing on each; ends sitting on the last one. The parent
   * should then place the actor at the last spot (it is already moved there).
   */
  const leap = useCallback(async (spots: Pt[], onLand?: (i: number) => void) => {
    const el = ref.current
    if (!el || spots.length < 2) return
    while (busy.current) await wait(120)
    const start = spots[0], end = spots[spots.length - 1]
    if (reduced()) {
      el.style.left = `${end.x}px`; el.style.top = `${end.y}px`
      return
    }
    busy.current = true
    const s = Number(el.dataset.scale) || 1
    const mover = el.querySelector<HTMLElement>("[data-fox-mover]")!
    const body = el.querySelector<HTMLElement>("[data-fox-body]")!
    const books = el.querySelector<HTMLElement>("[data-fox-books]")!
    const ring = el.querySelector<HTMLElement>("[data-fox-ring]")!
    // The whole leap is drawn from the first spot, where the actor stands now
    el.style.left = `${start.x}px`; el.style.top = `${start.y}px`
    let facing = spots[1].x < start.x - 4 ? -1 : 1
    body.style.transform = `scaleX(${facing})`
    books.style.transform = `scaleX(${facing})`
    const onBooks = frame.current <= 6
    if (onBooks) await play([[1, 200], [2, 200], [3, 240], [4, 240], [5, 260], [6, 260]])
    else await play([[10, 200], [9, 200]])

    for (let i = 1; i < spots.length; i++) {
      const from = spots[i - 1], to = spots[i]
      if (i > 1) {
        const f = to.x < from.x - 4 ? -1 : 1
        if (f !== facing) {
          // turns round on the spot
          await body.animate([{ transform: `scaleX(${facing})` }, { transform: `scaleX(${facing * 0.15}) scaleY(.96)` }, { transform: `scaleX(${f})` }], { duration: 220, easing: "ease-in-out" }).finished
          facing = f
          body.style.transform = `scaleX(${facing})`
        }
      }
      const fl = (p: Pt) => ({ x: p.x * facing * s, y: p.y * s })
      const lift = i === 1 && onBooks
      const c0 = lift ? fl(C6) : fl({ x: C9.x - SIT.x, y: C9.y - SIT.y })
      const c1 = fl({ x: C9.x - SIT.x, y: C9.y - SIT.y })
      const p0 = { x: from.x + c0.x, y: from.y + c0.y }
      const p1 = { x: to.x + c1.x, y: to.y + c1.y }
      const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y)
      const apex = { x: (p0.x + p1.x) / 2, y: Math.min(p0.y, p1.y) - Math.max(50, dist * 0.32) }
      const ms = flightMs(from, to)
      const t0 = performance.now()
      if (lift) books.style.opacity = "1"
      await new Promise<void>((done) => {
        const stepFn = (now: number) => {
          const t = Math.min(1, (now - t0) / ms)
          const u = t * 0.65 + t * t * (3 - 2 * t) * 0.35
          const cx = (1 - u) ** 2 * p0.x + 2 * (1 - u) * u * apex.x + u ** 2 * p1.x
          const cy = (1 - u) ** 2 * p0.y + 2 * (1 - u) * u * apex.y + u ** 2 * p1.y
          // from the books it springs straight into the flying pose; from the ground it pushes off crouched
          const f = t < 0.1 ? (lift ? 7 : 9) : t < 0.6 ? 7 : t < 1 ? 8 : 9
          const off = f <= 6 ? c0 : f >= 9 ? c1 : { x: 0, y: 0 }
          mover.style.transform = `translate(${cx - off.x - start.x}px, ${cy - off.y - start.y}px)`
          show(f, 0)
          if (t < 1) requestAnimationFrame(stepFn)
          else done()
        }
        requestAnimationFrame(stepFn)
      })
      ring.animate(
        [{ opacity: 1, transform: "scale(.35)" }, { opacity: 0.9, transform: "scale(1)", offset: 0.4 }, { opacity: 0, transform: "scale(1.45)" }],
        { duration: 1000, easing: "ease-out" },
      )
      body.animate([{ transform: `scaleX(${facing}) scale(1.05,.9)` }, { transform: `scaleX(${facing})` }], { duration: 320, easing: "ease-out" })
      onLand?.(i)
      if (i === 1 && lift) {
        books.animate([{ opacity: 1, filter: "brightness(1)" }, { opacity: 0.8, filter: "brightness(1.6) sepia(.4)", offset: 0.3 }, { opacity: 0, filter: "brightness(2)" }], { duration: 1100, easing: "ease-in", fill: "forwards" })
          .finished.then(() => { books.getAnimations().forEach((a) => a.cancel()); books.style.opacity = "0" })
      }
      if (i < spots.length - 1) await wait(STOPOVER_MS - 220)
    }
    // Lands and sits; the actor now stands on the last spot by itself
    el.style.left = `${end.x}px`; el.style.top = `${end.y}px`
    mover.style.transform = ""
    books.style.transform = `translate(${start.x - end.x}px, ${start.y - end.y}px) scaleX(${facing})`
    await play([[9, 240], [10, 280], [11, 0]], 170)
    busy.current = false
  }, [play, show])

  return useMemo(() => ({ ref, busy, leap, perk, peek, cheer }), [leap, perk, peek, cheer])
}
