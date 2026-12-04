"use client"

import Link from "next/link"
import { useCallback, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

/**
 * The children's lesson map: floating stone islands in a zig-zag, each with a carved tablet, joined by a
 * trail of glowing paw prints. The fox sleeps on the island of the next lesson. When a lesson has been
 * finished since the last visit (remembered on this device), the fox wakes, hops along the trail to the
 * new island and the prints light up behind it. With «reduce motion» it simply lies there.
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

const FOX_W = 164
const FOX_H = Math.round((FOX_W * 246) / 724)
/** Where the fox lies, from the island's anchor (middle of the moss): left of the tablet */
const FOX_SPOT: Pt = { x: -72, y: 8 }
const HOP_MS = 420
const PAW_STEP = 27

export function IslandMap({ isles, nextId, storeKey }: { isles: Isle[]; nextId: string | null; storeKey: string }) {
  const root = useRef<HTMLDivElement>(null)
  const fox = useRef<HTMLDivElement>(null)
  const [anchors, setAnchors] = useState<Pt[]>([])
  const [foxAt, setFoxAt] = useState<Pt | null>(null)
  const [awake, setAwake] = useState(false)
  // Prints of the stretch being walked: they light one after another, `at` (0…1) along the leap
  const [walk, setWalk] = useState<{ from: number; to: number; ms: number } | null>(null)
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

  const hop = useCallback((from: number, to: number) => {
    const el = fox.current
    const a = measure()
    if (!el || !a[to]) { busy.current = false; setPending(null); return }
    // The whole way along the trail, island by island
    const pts: Pt[] = []
    for (let s = from; s < to; s++) pts.push(...curvePoints(a[s], a[s + 1], 40, s === from))
    const lens = cumulative(pts)
    const total = lens[lens.length - 1] || 1
    const hops = Math.max(3, Math.round(total / 95))
    const ms = hops * HOP_MS
    const end = spot(a[to])
    const startSpot = spot(a[from])
    const frames: Keyframe[] = []
    const N = 48
    let i = 0
    for (let k = 0; k <= N; k++) {
      const t = k / N
      const d = t * total
      while (i < lens.length - 2 && lens[i + 1] < d) i++
      const f = (d - lens[i]) / ((lens[i + 1] - lens[i]) || 1)
      const p = { x: pts[i].x + (pts[i + 1].x - pts[i].x) * f, y: pts[i].y + (pts[i + 1].y - pts[i].y) * f }
      // Off the island and back onto one: the lying spot at both ends, the trail itself in between
      const w = Math.min(1, Math.abs(1 - 2 * t) * 1.6)
      const near = t < 0.5 ? startSpot : end
      const x = p.x + (near.x - (t < 0.5 ? a[from].x : a[to].x)) * w
      const y = p.y + (near.y - (t < 0.5 ? a[from].y : a[to].y)) * w
      const phase = (t * hops) % 1
      const lift = Math.sin(Math.PI * phase) * 30
      const dir = pts[Math.min(i + 1, pts.length - 1)].x - pts[i].x
      // squashed for a moment on each landing
      const squash = phase < 0.07 || phase > 0.95 ? 0.9 : 1
      frames.push({
        transform: `translate(${x - end.x}px, ${y - lift - end.y}px) scaleX(${dir < -0.5 ? -1 : 1}) scale(${2 - squash}, ${squash})`,
        offset: t,
      })
    }
    // Onto the new island at once, so the flight below (drawn from there) starts on the old one
    el.style.left = `${end.x - FOX_W / 2}px`
    el.style.top = `${end.y - FOX_H}px`
    setFoxAt(end)
    setPending(null)
    setWalk({ from, to, ms })
    const anim = el.animate(frames, { duration: ms, easing: "linear" })
    anim.onfinish = () => {
      el.animate(
        [{ transform: "scale(1.08, .9)" }, { transform: "scale(.97, 1.04)" }, { transform: "none" }],
        { duration: 360, easing: "ease-out" },
      )
      busy.current = false
      window.setTimeout(() => { setAwake(false); setWalk(null) }, 2200)
    }
  }, [measure])

  // Lays the trail and the fox out, and keeps them in place when the layout changes. The first time round
  // it also decides on a leap: when the next lesson is further on than where the fox lay last time on this device.
  useEffect(() => {
    const box = root.current
    if (!box) return
    let first = true
    const ro = new ResizeObserver(() => {
      const a = measure()
      setAnchors(a)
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
      setAwake(true)
      timer = window.setTimeout(() => hop(pending.from, pending.to), 700)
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
          const walking = walk && p.seg >= walk.from && p.seg < walk.to
          const pendingDim = pending && p.seg >= pending.from && p.seg < pending.to
          const lit = walked && !pendingDim
          const delay = walking ? ((p.seg - walk.from + p.at) / (walk.to - walk.from)) * walk.ms : 0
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
              className={cn(lit ? "fill-[#ffd99a]" : "fill-[#fff5e5]/25", walking && "[animation:lx-paw-light_.5s_ease-out_both]")}
              style={walking ? { animationDelay: `${delay}ms` } : undefined}
            />
          )
        })}
      </svg>

      <ol className="relative z-10 flex flex-col gap-4 sm:gap-2">
        {isles.map((isle, i) => (
          <li key={isle.id} className={cn("flex", i % 2 ? "justify-end" : "justify-start")}>
            <Island isle={isle} index={i} state={i === nextIdx ? "next" : nextIdx < 0 || i < nextIdx ? "done" : "ahead"} />
          </li>
        ))}
      </ol>

      {/* The fox, over everything */}
      {foxAt && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20">
          <div
            ref={fox}
            className="absolute"
            style={{ left: foxAt.x - FOX_W / 2, top: foxAt.y - FOX_H, width: FOX_W, height: FOX_H, transformOrigin: "50% 100%" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={awake ? "/brand/fox-wake.webp?p=isle" : "/brand/fox-idle.webp"}
              alt=""
              width={FOX_W}
              height={FOX_H}
              draggable={false}
              className="h-full w-full drop-shadow-[0_10px_14px_rgba(0,18,22,0.6)]"
            />
          </div>
        </div>
      )}
    </div>
  )
}

function spot(a: Pt): Pt {
  return { x: a.x + FOX_SPOT.x, y: a.y + FOX_SPOT.y }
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

/** One floating island: moss on a rock that narrows to a point, a carved tablet, a lantern, a waterfall */
function Island({ isle, index, state }: { isle: Isle; index: number; state: "done" | "next" | "ahead" }) {
  const fall = index % 3 !== 1
  return (
    <Link
      href={isle.href}
      className="group relative block w-[min(300px,72vw)] rounded-[40px] focus-visible:outline-offset-8"
      aria-label={`${isle.title}${state === "next" ? " — играть" : ""}, ${isle.stars} из 3 звёзд`}
    >
      <div className="relative h-[226px] transition-transform duration-300 group-hover:-translate-y-1.5">
        {state === "next" && (
          <span aria-hidden="true" className="absolute inset-x-0 -top-4 bottom-10 rounded-full bg-[radial-gradient(closest-side,rgba(255,214,150,0.35),transparent)]" />
        )}
        {/* rock */}
        <svg viewBox="0 0 250 130" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[156px] w-full overflow-visible">
          <defs>
            <linearGradient id={`rock-${index}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#7d8884" />
              <stop offset=".45" stopColor="#4c5856" />
              <stop offset="1" stopColor="#1e2c2e" />
            </linearGradient>
            <linearGradient id={`moss-${index}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#7fa35a" />
              <stop offset="1" stopColor="#3e6430" />
            </linearGradient>
            <linearGradient id={`fall-${index}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#e9fbff" stopOpacity=".9" />
              <stop offset="1" stopColor="#bfe9ef" stopOpacity="0" />
            </linearGradient>
          </defs>
          {/* body narrowing to a point, with strata */}
          <path d="M10 22 C14 46 34 56 52 72 C64 84 80 92 96 110 L112 126 L122 114 L134 128 L150 106 C168 90 190 78 206 62 C222 48 238 40 240 22 Z" fill={`url(#rock-${index})`} />
          <path d="M30 44 C70 54 120 52 170 50 M60 70 C100 78 150 76 196 66 M92 96 C112 100 136 100 160 94" stroke="#26353a" strokeOpacity=".55" strokeWidth="2" fill="none" />
          {/* hanging roots */}
          <path d="M70 60 C68 74 74 82 70 96 M178 58 C182 70 176 80 180 90 M122 104 C120 112 124 118 121 126" stroke="#2f3d22" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          {/* rim and moss */}
          <ellipse cx="125" cy="24" rx="117" ry="20" fill="#5c6764" />
          <ellipse cx="125" cy="20" rx="112" ry="17" fill={`url(#moss-${index})`} />
          <path d="M22 22 l3 -7 l2 7 M46 12 l2 -6 l3 6 M204 13 l3 -7 l2 7 M226 22 l2 -6 l3 6" stroke="#9cc46a" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          {fall && (
            <rect x={index % 3 ? 196 : 40} y="30" width="9" height="92" rx="4" fill={`url(#fall-${index})`} className="motion-safe:[animation:lx-fall_2.4s_linear_infinite]" />
          )}
        </svg>
        {/* the middle of the moss: where the trail meets the island */}
        <span data-isle-anchor aria-hidden="true" className="absolute bottom-[132px] left-1/2 h-0 w-0" />
        {/* tablet */}
        <span
          className={cn(
            "absolute bottom-[134px] left-[calc(50%+44px)] flex h-[110px] w-[100px] -translate-x-1/2 items-center justify-center rounded-b-[8px] rounded-t-[30px] border border-white/15",
            "bg-[linear-gradient(170deg,#9aa29d,#6a7370_55%,#4a5351)] shadow-[inset_0_2px_0_rgba(255,255,255,0.25),inset_0_-6px_12px_rgba(0,0,0,0.35),0_8px_16px_rgba(0,0,0,0.35)]",
            state === "next" && "shadow-[inset_0_2px_0_rgba(255,255,255,0.25),inset_0_-6px_12px_rgba(0,0,0,0.35),0_0_28px_rgba(255,206,130,0.55)]",
          )}
        >
          <span className="absolute inset-[7px] rounded-b-[5px] rounded-t-[24px] border border-black/20" aria-hidden="true" />
          {isle.glyph.kind === "letters" ? (
            <span
              dir="rtl"
              className={cn("relative font-hebrew text-[40px] font-semibold leading-none", state === "ahead" ? "text-[#f6e6cc]/70" : "text-[#ffe2a8]")}
              style={{ textShadow: state === "ahead" ? "0 1px 0 rgba(0,0,0,.4)" : "0 0 12px rgba(255,196,110,.9), 0 1px 0 rgba(0,0,0,.4)" }}
            >
              {isle.glyph.text}
            </span>
          ) : (
            <span className="relative text-[46px] leading-none drop-shadow-[0_0_10px_rgba(255,210,140,0.6)]">{isle.glyph.text}</span>
          )}
        </span>
        {/* lantern */}
        <span aria-hidden="true" className="absolute bottom-[134px] right-[16px] flex flex-col items-center">
          <span className="h-[6px] w-[16px] rounded-t-md bg-[#2b2118]" />
          <span className="relative h-[24px] w-[18px] rounded-[4px] border-2 border-[#2b2118] bg-[#ffcf7a] shadow-[0_0_18px_6px_rgba(255,190,100,0.55)] motion-safe:[animation:lx-flicker_3s_ease-in-out_infinite]" />
          <span className="h-[4px] w-[20px] rounded-sm bg-[#2b2118]" />
        </span>
      </div>

      {/* name and stars */}
      <span className="lx-glass relative mx-auto -mt-1 block w-max max-w-full rounded-2xl px-4 py-2 text-center">
        <span className="block text-[17px] font-semibold leading-tight text-lx-text">{isle.title}</span>
        <span className="mt-0.5 block text-[16px] tracking-[2px]" aria-hidden="true">
          {[1, 2, 3].map((n) => <span key={n} className={n > isle.stars ? "opacity-25 grayscale" : ""}>⭐</span>)}
        </span>
        {state === "next" && (
          <span className="lx-btn-sand mt-1.5 inline-flex h-8 items-center rounded-full px-4 text-sm font-semibold">Играть ▶</span>
        )}
      </span>
    </Link>
  )
}
