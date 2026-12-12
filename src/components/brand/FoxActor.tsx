"use client"

import { useCallback, useEffect, useMemo, useRef } from "react"

/**
 * The fox in the cloak, played from seven poses the teacher drew (keyed off the green screen, the books
 * taken out where the fox does not lie on them, sized so the fox stays the same size, stored at twice
 * the size so it stays crisp on sharp screens): asleep on its books → eyes open → sitting up on the books →
 * standing on them → in the air → landed, crouched → sitting on the ground. One pose dissolves into the
 * next, so it moves as one character, never a swapped picture; in the air it tilts along its arc.
 *
 * At rest it lies on its books, breathing; every few seconds it opens its eyes, and now and then sits up to
 * look round, then settles back. It can leap along an arc to another spot: it gets up, pushes off, flies,
 * lands in a ring of light and sits there (the books it left melt away).
 *
 * The parent places it by a spot (`at`): the bottom middle of the books, or under the sitting fox.
 * `useFoxActor` drives it. With «reduce motion» it lies still and simply appears at the new spot.
 */

type Pt = { x: number; y: number }
type Box = { x: number; y: number; w: number; h: number }

/**
 * The poses, each from its own anchor, in px at scale 1: 0–3 from the bottom middle of the books
 * (0 asleep, 1 eyes open, 2 sitting up, 3 standing), 4 (in the air) from its own middle,
 * 5 (landed, crouched) and 6 (sitting) from the spot under the sitting fox.
 */
const FRAMES: Box[] = [
  { x: -241.5, y: -162.3, w: 357.5, h: 166.5 },
  { x: -240.8, y: -161.5, w: 356.5, h: 165.5 },
  { x: -100.1, y: -270.2, w: 202.5, h: 236 },
  { x: -176.3, y: -215, w: 350, h: 217 },
  { x: -192, y: -77.6, w: 384, h: 155 },
  { x: -184.9, y: -166.9, w: 311.5, h: 160.5 },
  { x: -112.1, y: -236.5, w: 224.5, h: 241.5 },
]
const ASLEEP = 0, AWAKE = 1, SITS_UP = 2, STANDS = 3, FLIES = 4, LANDED = 5, SITS = 6
const BOOKS: Box = { x: -116.3, y: -57, w: 232, h: 59 }
/** The middle of the flying fox as it pushes off its books, and as it lands (from the spot under it) */
const C_TAKE: Pt = { x: 62.4, y: -127 }
const C_LAND: Pt = { x: -29.2, y: -86.7 }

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
  /** Size against the poses at scale 1 (the fox asleep on its books is 358 px wide at 1) */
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
      {/* its books: under it while it is on them, left behind (and melting away) when it leaps */}
      <div data-fox-books className="absolute start-0 top-0" style={{ transformOrigin: "0 0" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/fox-hop/books.webp" alt="" draggable={false}
          className={`absolute max-w-none select-none ${shadow}`}
          style={{ left: BOOKS.x * scale, top: BOOKS.y * scale, width: BOOKS.w * scale, height: BOOKS.h * scale }}
        />
      </div>
      <div data-fox-mover className="absolute start-0 top-0">
        {/* the ring that flares under the paws on landing */}
        <span
          data-fox-ring
          aria-hidden="true"
          className="pointer-events-none absolute rounded-[50%] border-2 border-[#ffd27a] opacity-0 shadow-[0_0_14px_4px_rgba(255,196,96,0.65),inset_0_0_10px_rgba(255,214,140,0.6)]"
          style={{ width: 300 * scale, height: 64 * scale, left: -150 * scale, top: -32 * scale }}
        />
        <div data-fox-body className="absolute start-0 top-0" style={{ transformOrigin: "0 0" }}>
          <div data-fox-breath className="absolute start-0 top-0 motion-safe:[animation:lx-fox-breath_3.6s_ease-in-out_infinite]" style={{ transformOrigin: "0 0" }}>
            {FRAMES.map((f, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={i}
                data-fox-frame={i}
                src={`/brand/fox-hop/f${i}.webp`}
                // Only the sleeping frame is seen at first; the others wait for a leap, so they load after the page's own
                // pictures instead of taking the line from them (a child's map waited for them, audit 12.12.2026)
                fetchPriority={i === ASLEEP ? undefined : "low"}
                alt=""
                draggable={false}
                className={`absolute max-w-none select-none ${shadow}`}
                style={{ left: f.x * scale, top: f.y * scale, width: f.w * scale, height: f.h * scale, opacity: i === ASLEEP ? 1 : 0 }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms))
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** A pose, how long it holds, and how long it takes to dissolve into it */
type Step = [frame: number, holdMs: number, fadeMs?: number]

/** Drives a FoxActor: its life while it waits, short scenes, and leaps from spot to spot */
export function useFoxActor({ alive = true }: { alive?: boolean } = {}) {
  const ref = useRef<HTMLDivElement>(null)
  const busy = useRef(false)
  const frame = useRef(ASLEEP)
  const layer = useRef(1)

  /** Shows a pose, dissolving the one before into it */
  const show = useCallback((i: number, fade = 220) => {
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

  const play = useCallback(async (steps: Step[]) => {
    for (const [i, ms, fade] of steps) { show(i, fade); await wait(ms) }
  }, [show])

  /** A short scene while it waits; ignored while another one runs */
  const scene = useCallback(async (steps: Step[]) => {
    if (busy.current || reduced() || !steps.length) return
    busy.current = true
    await play(steps)
    busy.current = false
  }, [play])

  /** Wakes, sits up on its books and looks round, then settles back (on the ground: sniffs and sits up) */
  const perk = useCallback(() => scene(frame.current >= LANDED
    ? [[LANDED, 620, 260], [SITS, 0, 300]]
    : [[AWAKE, 320, 220], [SITS_UP, 1700, 340], [AWAKE, 600, 340], [ASLEEP, 0, 260]],
  ), [scene])

  /** Opens its eyes for a moment and dozes off again */
  const peek = useCallback(() => scene(frame.current >= LANDED
    ? []
    : [[AWAKE, 700 + Math.random() * 900, 240], [ASLEEP, 0, 300]],
  ), [scene])

  /** Gets up, stands proudly on its books and settles back (on the ground: hops for joy): for a success */
  const cheer = useCallback(async () => {
    if (frame.current < LANDED) {
      await scene([[AWAKE, 180, 180], [SITS_UP, 380, 280], [STANDS, 1100, 300], [SITS_UP, 420, 300], [AWAKE, 520, 320], [ASLEEP, 0, 260]])
      return
    }
    const el = ref.current
    if (!el || busy.current || reduced()) return
    const up = -42 * (Number(el.dataset.scale) || 1)
    el.querySelector<HTMLElement>("[data-fox-mover]")?.animate(
      [{ translate: "0 0" }, { translate: `0 ${up}px`, scale: "0.98 1.03", offset: 0.4 }, { translate: "0 0", scale: "1.04 0.95", offset: 0.8 }, { translate: "0 0" }],
      { duration: 520, easing: "ease-out" },
    )
  }, [scene])

  // Its life while it waits: eyes open now and then, and sometimes it sits up to look round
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
    const books = el.querySelector<HTMLElement>("[data-fox-books]")!
    const onBooks = frame.current < LANDED
    if (reduced()) {
      el.style.left = `${end.x}px`; el.style.top = `${end.y}px`
      if (onBooks) { books.style.opacity = "0"; show(SITS, 0) }
      return
    }
    busy.current = true
    const s = Number(el.dataset.scale) || 1
    const mover = el.querySelector<HTMLElement>("[data-fox-mover]")!
    const body = el.querySelector<HTMLElement>("[data-fox-body]")!
    const ring = el.querySelector<HTMLElement>("[data-fox-ring]")!
    // The whole leap is drawn from the first spot, where the actor stands now
    el.style.left = `${start.x}px`; el.style.top = `${start.y}px`
    let facing = spots[1].x < start.x - 4 ? -1 : 1
    body.style.transform = `scaleX(${facing})`
    books.style.transform = `scaleX(${facing})`
    if (onBooks) await play([[AWAKE, 260, 200], [SITS_UP, 520, 300], [STANDS, 620, 300]])
    else await play([[LANDED, 420, 260]])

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
      const c0 = fl(lift ? C_TAKE : C_LAND)
      const c1 = fl(C_LAND)
      const p0 = { x: from.x + c0.x, y: from.y + c0.y }
      const p1 = { x: to.x + c1.x, y: to.y + c1.y }
      const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y)
      const apex = { x: (p0.x + p1.x) / 2, y: Math.min(p0.y, p1.y) - Math.max(50, dist * 0.32) }
      const ms = flightMs(from, to)
      const arc = (u: number) => ({
        x: (1 - u) ** 2 * p0.x + 2 * (1 - u) * u * apex.x + u ** 2 * p1.x,
        y: (1 - u) ** 2 * p0.y + 2 * (1 - u) * u * apex.y + u ** 2 * p1.y,
      })
      const t0 = performance.now()
      await new Promise<void>((done) => {
        const stepFn = (now: number) => {
          const t = Math.min(1, (now - t0) / ms)
          if (t < 1) {
            // flies along the arc from its middle, nose up as it rises and down as it falls
            const u = t * 0.65 + t * t * (3 - 2 * t) * 0.35
            const c = arc(u), a = arc(Math.min(1, u + 0.02)), b = arc(Math.max(0, u - 0.02))
            const tilt = Math.max(-20, Math.min(20, (Math.atan2(a.y - b.y, Math.abs(a.x - b.x) + 0.01) * 90) / Math.PI)) * facing
            mover.style.transform = `translate(${c.x - start.x}px, ${c.y - start.y}px) rotate(${tilt}deg)`
            show(FLIES, 0)
            requestAnimationFrame(stepFn)
          } else {
            // lands crouched, its paws on the spot
            mover.style.transform = `translate(${to.x - start.x}px, ${to.y - start.y}px)`
            show(LANDED, 90)
            done()
          }
        }
        requestAnimationFrame(stepFn)
      })
      ring.animate(
        [{ opacity: 1, transform: "scale(.35)" }, { opacity: 0.9, transform: "scale(1)", offset: 0.4 }, { opacity: 0, transform: "scale(1.45)" }],
        { duration: 1000, easing: "ease-out" },
      )
      body.animate([{ transform: `scaleX(${facing}) scale(1.05,.9)` }, { transform: `scaleX(${facing})` }], { duration: 320, easing: "ease-out" })
      onLand?.(i)
      if (lift) {
        books.animate([{ opacity: 1, filter: "brightness(1)" }, { opacity: 0.8, filter: "brightness(1.6) sepia(.4)", offset: 0.3 }, { opacity: 0, filter: "brightness(2)" }], { duration: 1100, easing: "ease-in", fill: "forwards" })
          .finished.then(() => { books.getAnimations().forEach((a) => a.cancel()); books.style.opacity = "0" })
      }
      if (i < spots.length - 1) await wait(STOPOVER_MS - 220)
    }
    // Lands and sits; the actor now stands on the last spot by itself
    el.style.left = `${end.x}px`; el.style.top = `${end.y}px`
    mover.style.transform = ""
    books.style.transform = `translate(${start.x - end.x}px, ${start.y - end.y}px) scaleX(${facing})`
    await play([[LANDED, 300, 0], [SITS, 0, 320]])
    busy.current = false
  }, [play, show])

  return useMemo(() => ({ ref, busy, leap, perk, peek, cheer }), [leap, perk, peek, cheer])
}
