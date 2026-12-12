"use client"

import Link from "next/link"
import { useCallback, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { FoxActor, foxTimeline, useFoxActor } from "@/components/brand/FoxActor"

/**
 * The children's lesson map: floating stone islands in a zig-zag, each with a carved tablet, joined by a
 * trail of glowing paw prints. The fox sleeps on its books on the island of the next lesson. When a lesson has been
 * finished since the last visit (remembered on this device), the fox wakes, gets up and leaps to the new
 * island, the prints lighting up beneath it, lands in a ring of light and sits there. Waiting, it breathes, opens its eyes and
 * now and then sits up to look round; a tap wakes it (see FoxActor). With «reduce motion» it simply lies there.
 */

export type Isle = {
  id: string
  href: string
  title: string
  stars: number
  glyph: { kind: "letters" | "emoji"; text: string }
}

type Pt = { x: number; y: number }
type Paw = { x: number; y: number; rot: number; seg: number; at: number }

/** Where the fox lies on its books, from the island's anchor (middle of the moss): left of the tablet */
const FOX_SPOT: Pt = { x: -52, y: 6 }
const PAW_STEP = 27

export function IslandMap({ isles, nextId, storeKey }: { isles: Isle[]; nextId: string | null; storeKey: string }) {
  const root = useRef<HTMLDivElement>(null)
  const actor = useFoxActor()
  const [anchors, setAnchors] = useState<Pt[]>([])
  const [foxAt, setFoxAt] = useState<Pt | null>(null)
  const [foxScale, setFoxScale] = useState(0.44)
  // Prints of the stretch being crossed: each island-to-island stretch lights during its flight
  const [walk, setWalk] = useState<{ from: number; times: { start: number; ms: number }[] } | null>(null)
  const [pending, setPending] = useState<{ from: number; to: number } | null>(null)
  const busy = useRef(false)

  const nextIdx = nextId ? isles.findIndex((i) => i.id === nextId) : -1

  const measure = useCallback(() => {
    const box = root.current
    if (!box) return []
    const o = box.getBoundingClientRect()
    return Array.from(box.querySelectorAll<HTMLElement>("[data-isle-anchor]")).map((el) => {
      const r = el.getBoundingClientRect()
      return { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2 }
    })
  }, [])

  const hop = useCallback(async (from: number, to: number) => {
    const a = measure()
    if (!a[to]) { busy.current = false; setPending(null); return }
    const spots = a.slice(from, to + 1).map(spot)
    setPending(null)
    setWalk({ from, times: foxTimeline(spots) })
    await actor.leap(spots)
    setFoxAt(spots[spots.length - 1])
    busy.current = false
    window.setTimeout(() => setWalk(null), 400)
  }, [measure, actor])

  // Lays the trail and the fox out, and keeps them in place when the layout changes. The first time round
  // it also decides on a leap: when the next lesson is further on than where the fox lay last time on this device.
  useEffect(() => {
    const box = root.current
    if (!box) return
    let first = true
    const ro = new ResizeObserver(() => {
      const a = measure()
      setAnchors(a)
      setFoxScale(box.clientWidth < 520 ? 0.34 : 0.44)
      if (nextIdx < 0 || !a[nextIdx]) return
      if (first) {
        first = false
        let before: string | null = null
        try { before = localStorage.getItem(storeKey) } catch { /* storage unavailable */ }
        try { localStorage.setItem(storeKey, isles[nextIdx].id) } catch { /* storage unavailable */ }
        const was = before ? isles.findIndex((i) => i.id === before) : -1
        if (was >= 0 && was < nextIdx && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          // A long way is shortened to the island just before
          const from = nextIdx - was > 3 ? nextIdx - 1 : was
          // The fox waits on the old island until the new one can be seen
          busy.current = true
          setFoxAt(spot(a[from]))
          setPending({ from, to: nextIdx })
          return
        }
      }
      if (!busy.current) setFoxAt(spot(a[nextIdx]))
    })
    ro.observe(box)
    return () => ro.disconnect()
    // The list and the storage key are read when the next lesson changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure, nextIdx])

  // The leap starts once the island it lands on can be seen
  useEffect(() => {
    if (!pending) return
    const target = root.current?.querySelectorAll("[data-isle-anchor]")[pending.to]
    if (!target) return
    let timer = 0
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return
      io.disconnect()
      timer = window.setTimeout(() => { void hop(pending.from, pending.to) }, 500)
    }, { threshold: 0.5 })
    io.observe(target)
    return () => { io.disconnect(); window.clearTimeout(timer) }
  }, [pending, hop])

  // Paw prints along the trail; `at` is how far along the walked stretch each one lies
  const paws: Paw[] = []
  for (let s = 0; s + 1 < anchors.length; s++) {
    const pts = curvePoints(anchors[s], anchors[s + 1], 60, true)
    const lens = cumulative(pts)
    const total = lens[lens.length - 1]
    let j = 0
    let n = 0
    for (let d = PAW_STEP * 0.6; d < total - PAW_STEP * 0.3; d += PAW_STEP, n++) {
      while (j < lens.length - 2 && lens[j + 1] < d) j++
      const f = (d - lens[j]) / ((lens[j + 1] - lens[j]) || 1)
      const dx = pts[j + 1].x - pts[j].x
      const dy = pts[j + 1].y - pts[j].y
      const len = Math.hypot(dx, dy) || 1
      const side = n % 2 ? 5 : -5
      paws.push({
        x: pts[j].x + dx * f + (-dy / len) * side,
        y: pts[j].y + dy * f + (dx / len) * side,
        rot: (Math.atan2(dy, dx) * 180) / Math.PI + 90,
        seg: s,
        at: d / total,
      })
    }
  }

  return (
    <div ref={root} className="relative mt-8">
      {/* The trail, under the islands */}
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 h-full w-full overflow-visible">
        <defs>
          <symbol id="lx-paw" viewBox="0 0 48 48">
            <ellipse cx="12" cy="17" rx="4.3" ry="6.3" transform="rotate(-23 12 17)" />
            <ellipse cx="21" cy="10" rx="4.1" ry="6.5" />
            <ellipse cx="30" cy="10" rx="4.1" ry="6.5" />
            <ellipse cx="39" cy="17" rx="4.3" ry="6.3" transform="rotate(23 39 17)" />
            <path d="M25 20C18 20 17 27 12 31C6 37 13 43 20 39Q25 36 30 39C37 43 44 37 38 31C33 27 32 20 25 20Z" />
          </symbol>
          <filter id="lx-paw-glow" x="-1" y="-1" width="3" height="3">
            <feGaussianBlur stdDeviation="2.4" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        {paws.map((p, k) => {
          const walked = nextIdx < 0 || p.seg < nextIdx
          const leg = walk ? walk.times[p.seg - walk.from] : undefined
          const walking = !!leg
          const pendingDim = pending && p.seg >= pending.from && p.seg < pending.to
          const lit = walked && !pendingDim
          const delay = leg ? leg.start + p.at * leg.ms : 0
          return (
            <use
              key={k}
              href="#lx-paw"
              width="15"
              height="15"
              x={-7.5}
              y={-7.5}
              transform={`translate(${p.x} ${p.y}) rotate(${p.rot})`}
              filter={lit ? "url(#lx-paw-glow)" : undefined}
              className={cn(lit ? "fill-[#ffd99a]" : "fill-white/55", walking && "[animation:lx-paw-light_.5s_ease-out_both]")}
              style={walking ? { animationDelay: `${delay}ms` } : undefined}
            />
          )
        })}
      </svg>

      <ol className="relative z-10 flex flex-col gap-2 sm:-mt-2 sm:gap-0">
        {isles.map((isle, i) => (
          <li key={isle.id} className={cn("flex", i % 2 ? "justify-end" : "justify-start")}>
            <Island isle={isle} index={i} state={i === nextIdx ? "next" : nextIdx < 0 || i < nextIdx ? "done" : "ahead"} />
          </li>
        ))}
      </ol>

      {/* The fox, over everything */}
      {foxAt && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20">
          <FoxActor actorRef={actor.ref} scale={foxScale} at={foxAt} className="pointer-events-auto cursor-pointer" onClick={() => { void actor.perk() }} title="Лисичка" />
        </div>
      )}
    </div>
  )
}

/** Where the fox lies on an island: left of the tablet, never past the left edge */
function spot(a: Pt): Pt {
  return { x: Math.max(100, a.x + FOX_SPOT.x), y: a.y + FOX_SPOT.y }
}

/** From one island down to the next: out under the first, in from the side onto the second */
function curvePoints(a: Pt, b: Pt, n: number, withFirst: boolean): Pt[] {
  const dy = b.y - a.y
  const c1 = { x: a.x + (b.x - a.x) * 0.15, y: a.y + dy * 0.75 }
  const c2 = { x: b.x - (b.x - a.x) * 0.8, y: b.y + 6 }
  const out: Pt[] = []
  for (let i = withFirst ? 0 : 1; i <= n; i++) {
    const t = i / n
    const u = 1 - t
    out.push({
      x: u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * b.x,
      y: u * u * u * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * b.y,
    })
  }
  return out
}

function cumulative(pts: Pt[]): number[] {
  const out = [0]
  for (let i = 1; i < pts.length; i++) out.push(out[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y))
  return out
}

/**
 * The painted floating islands (public/kids): a house on a rock with an empty plaque over the door, where the
 * lesson's letters or picture are written. `plaque` is that board in % of the picture. Every second one is mirrored,
 * so a row of the same house still reads as a winding path.
 */
const ISLES = [
  { src: "/kids/isle-house-1", w: 1132, h: 1000, plaque: { l: 51.3, t: 18.3, w: 21, h: 10.6 }, anchor: { x: 47, y: 53 } },
] as const

/** One floating island: the painted house on its rock, the lesson on its plaque, the name and stars in glass */
function Island({ isle, index, state }: { isle: Isle; index: number; state: "done" | "next" | "ahead" }) {
  const art = ISLES[index % ISLES.length]
  const flip = index % 2 === 1
  const plaqueLeft = flip ? 100 - art.plaque.l - art.plaque.w : art.plaque.l
  return (
    <Link
      href={isle.href}
      className="lx-kisle group relative block w-[min(340px,78vw)] rounded-[40px] focus-visible:outline-offset-8"
      data-state={state}
      aria-label={`${isle.title}${state === "next" ? " — играть" : ""}, ${isle.stars} из 3 звёзд`}
    >
      <div className="relative transition-transform duration-300 group-hover:-translate-y-1.5" style={{ aspectRatio: `${art.w} / ${art.h}` }}>
        {state === "next" && (
          <span aria-hidden="true" className="absolute inset-[-6%] rounded-full bg-[radial-gradient(closest-side,rgba(255,230,170,0.55),transparent)]" />
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`${art.src}.webp`}
          srcSet={`${art.src}.webp 480w, ${art.src}@1.5x.webp 720w, ${art.src}@2x.webp 960w`}
          sizes="(max-width: 440px) 78vw, 340px"
          alt=""
          width={art.w}
          height={art.h}
          className={cn("relative block h-full w-full drop-shadow-[0_18px_22px_rgba(10,40,80,0.35)]", flip && "-scale-x-100")}
          loading={index > 2 ? "lazy" : undefined}
          fetchPriority={index === 0 ? "high" : undefined}
        />
        {/* the lesson on the plaque over the door */}
        <span
          aria-hidden="true"
          className="absolute flex items-center justify-center"
          style={{ left: `${plaqueLeft + 1.2}%`, top: `${art.plaque.t + 1.2}%`, width: `${art.plaque.w - 2.4}%`, height: `${art.plaque.h - 2.4}%` }}
        >
          {isle.glyph.kind === "letters" ? (
            <span dir="rtl" className="font-hebrew text-[clamp(20px,7vw,30px)] font-bold leading-none text-[#ffe2a8] [text-shadow:0_0_10px_rgba(255,196,110,0.9),0_1px_0_rgba(0,0,0,0.5)]">
              {isle.glyph.text}
            </span>
          ) : (
            <span className="text-[clamp(18px,6vw,26px)] leading-none drop-shadow-[0_0_8px_rgba(255,210,140,0.7)]">{isle.glyph.text}</span>
          )}
        </span>
        {/* where the trail meets the island and the fox lies: the middle of the paving */}
        <span data-isle-anchor aria-hidden="true" className="absolute h-0 w-0" style={{ left: `${flip ? 100 - art.anchor.x : art.anchor.x}%`, top: `${art.anchor.y}%` }} />

        {/* name and stars, on the rock */}
        <span className={cn("lx-glass absolute bottom-[3%] left-1/2 block w-max max-w-[86%] -translate-x-1/2 rounded-2xl px-5 py-2 text-center", state === "next" && "lx-kisle-next")}>
          <span className="block text-[18px] font-semibold leading-tight text-lx-text [text-shadow:0_1px_2px_rgba(0,0,0,0.35)]"><bdi>{isle.title}</bdi></span>
          <span className="mt-1 flex justify-center gap-1" aria-hidden="true">
            {[1, 2, 3].map((n) => <Star key={n} on={n <= isle.stars} />)}
          </span>
          {state === "next" && (
            <span className="lx-btn-sand mt-2 inline-flex h-11 items-center gap-1.5 rounded-full px-6 text-[16px] font-bold">Играть ▶</span>
          )}
        </span>
      </div>
    </Link>
  )
}

function Star({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5">
      <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"
        fill={on ? "#f6c768" : "rgba(255,255,255,0.18)"} stroke={on ? "#ffe7b0" : "rgba(255,255,255,0.45)"} strokeWidth=".8" />
    </svg>
  )
}
