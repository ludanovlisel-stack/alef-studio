"use client"

import { useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

/**
 * The cinematic environment behind every screen: dusk over still water, a cliff with a sleeping castle
 * and waterfalls, a stone portal glowing from within, a floating letter stone, foliage in the corners.
 *
 * It is drawn in SVG and gradients as a stand-in: the kit has no clean landscape plates yet. When the
 * painted layers arrive (see SCENE_PLATES), they replace the drawing without touching the pages.
 *
 *   home   — full scene, 4–12 px parallax under the cursor, water shimmer, rare particles
 *   app    — the same scene, still, slightly darker (cabinets)
 *   lesson — the scene blurred and darkened; the learning material on top stays sharp
 *
 * Decorative only: aria-hidden, pointer-events none, no filter on any parent of the interface.
 */

export type SceneVariant = "home" | "app" | "lesson"

/** Painted plates to drop in when they exist (public/scenes/…). null = the drawn stand-in. */
export const SCENE_PLATES: Record<SceneVariant, string | null> = {
  home: null,
  app: null,
  lesson: null,
}

export function SceneBackdrop({ variant = "app", className }: { variant?: SceneVariant; className?: string }) {
  const root = useRef<HTMLDivElement>(null)
  const live = variant === "home"

  useEffect(() => {
    if (!live) return
    const el = root.current
    if (!el) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const coarse = window.matchMedia("(pointer: coarse)").matches
    if (reduce || coarse) return
    const layers = Array.from(el.querySelectorAll<SVGGElement>("[data-depth]"))
    let frame = 0
    let tx = 0, ty = 0
    function onMove(e: PointerEvent) {
      tx = e.clientX / window.innerWidth - 0.5
      ty = e.clientY / window.innerHeight - 0.5
      if (!frame) frame = requestAnimationFrame(apply)
    }
    function apply() {
      frame = 0
      for (const l of layers) {
        const d = Number(l.dataset.depth)
        l.style.transform = `translate(${(-tx * d).toFixed(2)}px, ${(-ty * d * 0.6).toFixed(2)}px)`
      }
    }
    window.addEventListener("pointermove", onMove, { passive: true })
    return () => { window.removeEventListener("pointermove", onMove); if (frame) cancelAnimationFrame(frame) }
  }, [live])

  const plate = SCENE_PLATES[variant]

  return (
    <div
      ref={root}
      aria-hidden="true"
      className={cn("pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-lx-deep", className)}
    >
      <div className={cn("absolute inset-0", variant === "lesson" && "scale-105 blur-[16px]")}>
        {plate ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={plate} alt="" className="h-full w-full object-cover" fetchPriority="high" />
        ) : (
          <SceneDrawing live={live} />
        )}
      </div>
      {/* Legibility: darker toward the reading areas */}
      <div
        className="absolute inset-0"
        style={{
          background:
            variant === "home"
              ? "radial-gradient(ellipse 30% 40% at 81% 46%, rgba(255,206,140,0.24), rgba(255,206,140,0) 70%), linear-gradient(90deg, rgba(9,36,34,0.6) 0%, rgba(9,36,34,0.28) 38%, rgba(9,36,34,0.04) 62%, rgba(9,36,34,0) 75%), linear-gradient(180deg, rgba(9,36,34,0.05) 0%, rgba(9,36,34,0) 30%, rgba(14,40,33,0.5) 100%)"
              : variant === "app"
                ? "linear-gradient(180deg, rgba(4,31,36,0.05) 0%, rgba(4,31,36,0.35) 100%), linear-gradient(90deg, rgba(4,31,36,0.42), rgba(4,31,36,0.05) 60%)"
                : "rgba(4,31,36,0.38)",
        }}
      />
      {/* Home only: a warm evening tint over the whole painting, so it reads golden rather than cold teal */}
      {variant === "home" && (
        <div className="absolute inset-0 mix-blend-soft-light" style={{ background: "linear-gradient(180deg, rgba(255,186,112,0.22) 0%, rgba(229,195,138,0.16) 55%, rgba(120,146,123,0.2) 100%)" }} />
      )}
      <div className={cn("absolute inset-0", variant === "home" ? "shadow-[inset_0_0_140px_rgba(10,26,20,0.55)]" : "shadow-[inset_0_0_140px_rgba(2,16,19,0.7)]")} />
    </div>
  )
}

const LETTERS = ["א", "ב", "ל", "ש", "מ", "ע"]
/** Vines on the arch of the home scene: x, y, length */
const VINES: Array<[number, number, number]> = [[1150, 330, 120], [1186, 280, 90], [1470, 320, 150], [1440, 270, 80]]

function SceneDrawing({ live }: { live: boolean }) {
  const anim = live ? "lx-anim" : ""
  return (
    <svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
      <defs>
        <linearGradient id="lx-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#072b31" />
          <stop offset="0.22" stopColor="#11474c" />
          <stop offset="0.4" stopColor="#2c6b6a" />
          <stop offset="0.52" stopColor="#8a8f84" />
          <stop offset="0.6" stopColor="#e0a690" />
          <stop offset="0.645" stopColor="#f6cfa6" />
          <stop offset="0.665" stopColor="#3f7774" />
          <stop offset="1" stopColor="#062a2f" />
        </linearGradient>
        <radialGradient id="lx-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff0d2" stopOpacity="0.95" />
          <stop offset="0.25" stopColor="#f3c99b" stopOpacity="0.55" />
          <stop offset="0.6" stopColor="#d89489" stopOpacity="0.18" />
          <stop offset="1" stopColor="#d89489" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="lx-portal-light" cx="0.5" cy="0.62" r="0.6">
          <stop offset="0" stopColor="#fff4dc" />
          <stop offset="0.35" stopColor="#f6cf98" />
          <stop offset="0.7" stopColor="#d99a82" stopOpacity="0.85" />
          <stop offset="1" stopColor="#7d8d82" stopOpacity="0.4" />
        </radialGradient>
        <linearGradient id="lx-stone" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e2d4b4" />
          <stop offset="0.45" stopColor="#a69d84" />
          <stop offset="1" stopColor="#56655d" />
        </linearGradient>
        <linearGradient id="lx-cliff" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1f5551" />
          <stop offset="0.5" stopColor="#123f41" />
          <stop offset="1" stopColor="#0a2f33" />
        </linearGradient>
        <linearGradient id="lx-far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3f706e" />
          <stop offset="1" stopColor="#1d4f52" />
        </linearGradient>
        <linearGradient id="lx-fall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e9f5ef" stopOpacity="0.85" />
          <stop offset="0.7" stopColor="#bfe0d8" stopOpacity="0.5" />
          <stop offset="1" stopColor="#bfe0d8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="lx-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2f6d6c" />
          <stop offset="0.4" stopColor="#0f4447" />
          <stop offset="1" stopColor="#052529" />
        </linearGradient>
        <linearGradient id="lx-reflect" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd9a6" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffd9a6" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="lx-leaf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3d6b45" />
          <stop offset="1" stopColor="#0d3326" />
        </linearGradient>
        <linearGradient id="lx-rock" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4f5f57" />
          <stop offset="0.35" stopColor="#24393a" />
          <stop offset="1" stopColor="#081d20" />
        </linearGradient>
        <radialGradient id="lx-window" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffe2a8" />
          <stop offset="1" stopColor="#ffb56b" stopOpacity="0" />
        </radialGradient>
        <filter id="lx-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="26" />
        </filter>
        <filter id="lx-mist" x="-50%" y="-5%" width="200%" height="110%">
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
        <filter id="lx-haze" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <filter id="lx-glowf" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="5" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>

      {/* Sky and horizon */}
      <rect width="1600" height="1000" fill="url(#lx-sky)" />
      <g data-depth="3">
        <circle cx="1240" cy="470" r="420" fill="url(#lx-sun)" />
        <g filter="url(#lx-soft)">
          <ellipse cx="380" cy="150" rx="360" ry="70" fill="#2a7472" opacity="0.6" />
          <ellipse cx="1000" cy="230" rx="300" ry="52" fill="#d98d86" opacity="0.62" />
          <ellipse cx="1360" cy="170" rx="260" ry="46" fill="#eaa898" opacity="0.6" />
          <ellipse cx="760" cy="330" rx="340" ry="44" fill="#d39088" opacity="0.5" />
          <ellipse cx="1480" cy="350" rx="200" ry="34" fill="#f6cfae" opacity="0.6" />
          <ellipse cx="1120" cy="420" rx="380" ry="36" fill="#f3bfa0" opacity="0.45" />
        </g>
        {/* Lit cloud tops */}
        <g filter="url(#lx-haze)" opacity="0.7">
          <ellipse cx="1010" cy="214" rx="170" ry="14" fill="#ffd9c0" />
          <ellipse cx="1350" cy="156" rx="150" ry="12" fill="#ffe2c9" />
          <ellipse cx="1470" cy="338" rx="110" ry="9" fill="#fff0d8" />
        </g>
        {/* A pale moon behind the clouds */}
        <circle cx="1530" cy="120" r="70" fill="#cfe3da" opacity="0.12" />
        <circle cx="1530" cy="120" r="56" fill="#e4efe8" opacity="0.1" />
      </g>

      {/* Distant ridges */}
      <g data-depth="4" opacity="0.85">
        <path d="M0 620 L90 585 L180 600 L300 560 L410 590 L520 570 L640 600 L760 575 L880 605 L1000 585 L1120 610 L1240 590 L1380 615 L1500 595 L1600 610 L1600 660 L0 660 Z" fill="url(#lx-far)" filter="url(#lx-haze)" />
      </g>

      {/* The cliff with the castle and waterfalls */}
      <g data-depth="6">
        <path
          d="M360 660 L380 560 L420 520 L430 470 L470 445 L500 400 L540 392 L560 350 L600 345 L640 330 L700 336 L735 360 L780 372 L800 410 L840 430 L860 480 L900 505 L920 560 L960 600 L980 660 Z"
          fill="url(#lx-cliff)"
        />
        <path d="M380 560 L420 520 L430 470 L470 445 L500 400 L540 392 L560 350 L600 345 L640 330 L700 336 L735 360 L780 372 L800 410 L840 430 L860 480 L900 505 L920 560" fill="none" stroke="#f3c79a" strokeOpacity="0.45" strokeWidth="2.5" filter="url(#lx-mist)" />
        {/* Castle silhouette */}
        <g fill="#1d5455">
          <rect x="560" y="290" width="22" height="62" />
          <path d="M556 292 L571 262 L586 292 Z" />
          <rect x="600" y="270" width="34" height="80" />
          <path d="M596 272 L617 232 L638 272 Z" />
          <rect x="645" y="300" width="60" height="44" />
          <rect x="690" y="282" width="18" height="60" />
          <path d="M686 284 L699 258 L712 284 Z" />
          <rect x="520" y="322" width="48" height="30" />
          {/* Colonnade */}
          <rect x="430" y="420" width="70" height="8" />
          {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={434 + i * 15} y="428" width="5" height="26" />)}
        </g>
        {[
          [571, 318], [612, 300], [624, 300], [618, 330], [660, 320], [699, 306], [540, 335],
        ].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="7" fill="url(#lx-window)" opacity="0.9" />)}
        {/* Trees on the ledges */}
        <g fill="#0f3b35">
          <path d="M760 380 l14 -42 l14 42 Z" /><path d="M788 392 l11 -34 l11 34 Z" />
          <path d="M470 446 l12 -38 l12 38 Z" /><path d="M846 438 l10 -30 l10 30 Z" />
        </g>
        {/* Waterfalls */}
        <g filter="url(#lx-mist)">
          {[[742, 372, 230], [808, 420, 190], [455, 470, 160], [890, 510, 120]].flatMap(([x, y, h], i) =>
            [0, 5, 10].map((dx, k) => (
              <rect key={`${i}-${k}`} x={x + dx} y={y + k * 4} width={k === 1 ? 4 : 3} height={h - k * 6} rx="1.5" fill="url(#lx-fall)" opacity={k === 1 ? 0.9 : 0.6} />
            )),
          )}
        </g>
        {[742, 808, 455, 890].map((x, i) => (
          <ellipse key={i} cx={x + 7} cy={[602, 610, 630, 630][i]} rx="34" ry="8" fill="#d8efe7" opacity="0.28" filter="url(#lx-haze)" />
        ))}
      </g>

      {/* The portal */}
      <g data-depth="8">
        {/* Far waterfalls seen through and around the arch */}
        <g filter="url(#lx-mist)">
          {[1452, 1460, 1500, 1508, 1518].map((x, i) => <rect key={x} x={x} y={150 + i * 12} width="4" height={460 - i * 10} rx="2" fill="url(#lx-fall)" opacity="0.7" />)}
        </g>
        {/* Light inside the arch */}
        <path d="M1170 640 L1170 400 A140 150 0 0 1 1450 400 L1450 640 Z" fill="url(#lx-portal-light)" />
        <g filter="url(#lx-mist)">
          {[1298, 1306, 1314].map((x) => <rect key={x} x={x} y="260" width="4" height="380" rx="2" fill="#fff8ea" opacity="0.5" />)}
        </g>
        {/* Stone ring */}
        <path
          d="M1130 650 L1130 400 A180 190 0 0 1 1490 400 L1490 650 L1450 650 L1450 400 A140 150 0 0 0 1170 400 L1170 650 Z"
          fill="url(#lx-stone)"
        />
        {/* Voussoir joints */}
        <g stroke="#2b3a36" strokeWidth="2" opacity="0.55">
          {Array.from({ length: 11 }, (_, i) => {
            const a = Math.PI - (i * Math.PI) / 10
            const cx = 1310, cy = 400
            const x1 = cx + 140 * Math.cos(a), y1 = cy - 150 * Math.sin(a)
            const x2 = cx + 180 * Math.cos(a), y2 = cy - 190 * Math.sin(a)
            return <line key={i} x1={x1.toFixed(1)} y1={y1.toFixed(1)} x2={x2.toFixed(1)} y2={y2.toFixed(1)} />
          })}
          {[450, 500, 550, 600].map((y) => <g key={y}><line x1="1130" y1={y} x2="1170" y2={y} /><line x1="1450" y1={y} x2="1490" y2={y} /></g>)}
        </g>
        {/* Rim light on the stones */}
        <path d="M1170 650 L1170 400 A140 150 0 0 1 1450 400 L1450 650" fill="none" stroke="#ffd9a4" strokeWidth="3" opacity="0.6" filter="url(#lx-glowf)" />
        {/* Ivy */}
        <g fill="#1f4f39" opacity="0.9">
          {[[1140, 330], [1160, 300], [1185, 270], [1452, 290], [1475, 330], [1486, 380], [1135, 420]].map(([x, y], i) => (
            <ellipse key={i} cx={x} cy={y} rx="14" ry="7" transform={`rotate(${i * 37} ${x} ${y})`} />
          ))}
        </g>
        {/* Home only: vines hanging from the arch, a few leaves catching the light */}
        {live && (
          <g>
            {VINES.map(([x, y, h], i) => (
              <path key={i} d={`M${x} ${y} C${x + (i % 2 ? 10 : -10)} ${y + h * 0.4} ${x + (i % 2 ? -8 : 8)} ${y + h * 0.7} ${x + 3} ${y + h}`} fill="none" stroke="#2c5a3e" strokeWidth="2" opacity="0.85" />
            ))}
            {Array.from({ length: 22 }, (_, i) => {
              const [vx, vy, vh] = VINES[i % 4]
              const t = ((i * 37) % 100) / 100
              const x = (vx + (i % 2 ? 7 : -7) * Math.sin(t * 6)).toFixed(1)
              const y = (vy + vh * t).toFixed(1)
              return <ellipse key={i} cx={x} cy={y} rx="9" ry="4.5" fill={i % 3 ? "#3f6e48" : "#78927b"} opacity="0.9" transform={`rotate(${(i * 47) % 180} ${x} ${y})`} />
            })}
            {[[1160, 300], [1462, 300], [1200, 262]].map(([x, y], i) => (
              <ellipse key={`l${i}`} cx={x} cy={y} rx="10" ry="5" fill="#e5c38a" opacity="0.55" transform={`rotate(${i * 50 + 20} ${x} ${y})`} />
            ))}
          </g>
        )}
        {/* Stairs into the water */}
        <path d="M1110 650 L1510 650 L1530 672 L1090 672 Z" fill="#5d6a5e" />
        <path d="M1090 672 L1530 672 L1550 694 L1070 694 Z" fill="#43534c" />
      </g>

      {/* Floating letter stone */}
      <g data-depth="10">
        <g className={anim} style={{ transformOrigin: "1290px 455px", transformBox: "view-box", animation: live ? "lx-float 7s ease-in-out infinite" : undefined, ["--lx-tilt" as string]: "-9deg", transform: "rotate(-9deg)" }}>
          <rect x="1222" y="388" width="136" height="136" rx="16" fill="url(#lx-stone)" stroke="#d8c6a2" strokeOpacity="0.5" />
          <rect x="1232" y="398" width="116" height="116" rx="12" fill="none" stroke="#2e3e3a" strokeOpacity="0.35" />
          <text x="1290" y="492" textAnchor="middle" fontSize="92" fontFamily="var(--font-noto-hebrew), serif" fontWeight="600" fill="#ffd796" filter="url(#lx-glowf)">א</text>
        </g>
      </g>

      {/* Water */}
      <rect x="0" y="660" width="1600" height="340" fill="url(#lx-water)" />
      <path d="M1170 662 L1450 662 L1520 1000 L1100 1000 Z" fill="url(#lx-reflect)" opacity="0.5" />
      <ellipse cx="1240" cy="700" rx="320" ry="26" fill="#ffd9a6" opacity="0.18" filter="url(#lx-haze)" />
      <g>
        {Array.from({ length: 16 }, (_, i) => {
          const y = 680 + i * 19 + (i % 3) * 4
          const x = 980 + ((i * 137) % 520)
          const w = 40 + ((i * 53) % 120)
          return (
            <rect
              key={i} x={x} y={y} width={w} height="2" rx="1" fill="#ffe6bf"
              className={anim}
              style={{ opacity: 0.35, animation: live ? `lx-shimmer ${4 + (i % 5)}s ease-in-out ${(i % 7) * 0.6}s infinite` : undefined, transformBox: "fill-box" }}
            />
          )
        })}
        {Array.from({ length: 10 }, (_, i) => (
          <rect key={`b${i}`} x={120 + i * 85} y={700 + (i % 4) * 30} width={50 + (i % 3) * 30} height="1.5" fill="#9fd3cb" opacity="0.18" />
        ))}
      </g>

      {/* Foreground rocks */}
      <g data-depth="12">
        <path d="M0 860 L80 800 L190 790 L280 830 L360 900 L420 1000 L0 1000 Z" fill="url(#lx-rock)" />
        <path d="M1600 760 L1520 780 L1440 840 L1390 920 L1370 1000 L1600 1000 Z" fill="url(#lx-rock)" />
        <path d="M980 960 L1060 920 L1160 925 L1230 960 L1260 1000 L960 1000 Z" fill="url(#lx-rock)" opacity="0.9" />
        <path d="M80 800 L190 790 L280 830" fill="none" stroke="#c9b38d" strokeOpacity="0.3" strokeWidth="2" />
        <path d="M1600 760 L1520 780 L1440 840" fill="none" stroke="#c9b38d" strokeOpacity="0.25" strokeWidth="2" />
      </g>

      {/* Foliage in the corners */}
      <g data-depth="12">
        <Foliage x={-10} y={-20} flip={false} />
        <Foliage x={-30} y={520} flip={false} small />
        <Foliage x={1610} y={-40} flip small />
        {/* Soft blossoms by the rocks: in the cabinets only; the public page keeps a quieter, more grown-up scene */}
        {!live && [[70, 770], [128, 742], [40, 720], [160, 790]].map(([x, y], i) => <Blossom key={i} x={x} y={y} r={i % 2 ? 11 : 14} />)}
      </g>

      {/* Drifting motes of warm light, only on the public page; most of them near the glowing portal */}
      {live && (
        <g>
          {Array.from({ length: 12 }, (_, i) => (
            <circle
              key={i}
              cx={i < 7 ? 1080 + ((i * 131) % 480) : 200 + ((i * 211) % 900)}
              cy={i < 7 ? 300 + ((i * 89) % 380) : 560 + ((i * 97) % 340)}
              r={i % 3 === 0 ? 2.2 : 1.4}
              fill="#ffe5b8"
              className="lx-anim"
              style={{ animation: `lx-drift ${9 + (i % 5) * 2}s linear ${(i * 1.3) % 9}s infinite`, opacity: 0 }}
            />
          ))}
        </g>
      )}

      {/* Floating letters, faint, in the sky */}
      <g opacity={live ? 0.09 : 0.16} fontFamily="var(--font-noto-hebrew), serif" fill="#f6e6cc">
        {LETTERS.map((l, i) => (
          <text key={l} x={140 + i * 230} y={120 + ((i * 71) % 180)} fontSize={28 + (i % 3) * 10}>{l}</text>
        ))}
      </g>
    </svg>
  )
}

function Foliage({ x, y, flip, small }: { x: number; y: number; flip: boolean; small?: boolean }) {
  const s = small ? 0.7 : 1
  const leaves = [
    [40, 60, 30], [90, 40, 10], [140, 90, 50], [70, 130, 80], [180, 40, -10], [30, 190, 100], [120, 170, 70], [210, 120, 30], [60, 250, 110],
  ]
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <path d="M0 0 C60 60 120 120 240 160" stroke="#1d3b2c" strokeWidth="4" fill="none" />
      <path d="M0 40 C40 120 60 200 70 290" stroke="#1d3b2c" strokeWidth="3" fill="none" />
      {leaves.map(([lx, ly, r], i) => (
        <g key={i} transform={`translate(${lx} ${ly}) rotate(${r})`}>
          <path d="M0 0 C18 -14 52 -12 70 0 C52 12 18 14 0 0 Z" fill="url(#lx-leaf)" />
          <path d="M2 0 L66 0" stroke="#d9c79c" strokeOpacity="0.25" strokeWidth="1" />
          <path d="M0 0 C18 -14 52 -12 70 0" fill="none" stroke="#e8cf9a" strokeOpacity="0.35" strokeWidth="1.2" />
        </g>
      ))}
    </g>
  )
}

function Blossom({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r * 1.8} fill="#f3b8a6" opacity="0.12" />
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="0" cy={-r * 0.62} rx={r * 0.42} ry={r * 0.66} fill="#f2c2b2" opacity="0.88" transform={`rotate(${a})`} />
      ))}
      <circle r={r * 0.26} fill="#e8b25e" />
    </g>
  )
}
