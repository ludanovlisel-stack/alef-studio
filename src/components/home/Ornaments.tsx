import { cn } from "@/lib/utils"

/*
 * Small drawn ornaments for the home page: olive sprigs, Hebrew letter marks, pools of warm light,
 * fireflies and the dividers between sections. All decorative: aria-hidden, no pointer events.
 * The olive is the plant of the Land of Israel; the letters are the alphabet the student is about to open.
 */

/** A fine olive sprig in gold line and soft sage leaves */
export function OliveSprig({ className, flip, tone = "gold" }: { className?: string; flip?: boolean; tone?: "gold" | "ink" }) {
  const stem = tone === "ink" ? "#8a6a33" : "#E5C38A"
  const leafA = tone === "ink" ? "#78927B" : "#9bb08f"
  const leafB = tone === "ink" ? "#4f6b55" : "#5f7a62"
  const leaves: Array<[number, number, number, number]> = [
    // x, y, rotation, length
    [30, 52, -38, 30], [44, 66, 32, 28], [62, 40, -44, 32], [78, 56, 28, 30], [96, 30, -40, 30],
    [112, 46, 30, 28], [130, 24, -34, 26], [146, 36, 24, 24], [160, 18, -20, 20],
  ]
  return (
    <svg viewBox="0 0 190 90" className={cn("pointer-events-none", className)} aria-hidden="true" style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <defs>
        <linearGradient id={`olive-leaf-${tone}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={leafA} />
          <stop offset="1" stopColor={leafB} />
        </linearGradient>
      </defs>
      <path d="M8 78 C50 66 98 44 176 14" fill="none" stroke={stem} strokeWidth="1.4" strokeLinecap="round" opacity="0.9" />
      {leaves.map(([x, y, r, l], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
          <path d={`M0 0 C${l * 0.3} ${-l * 0.22} ${l * 0.75} ${-l * 0.2} ${l} 0 C${l * 0.75} ${l * 0.2} ${l * 0.3} ${l * 0.22} 0 0 Z`} fill={`url(#olive-leaf-${tone})`} opacity="0.85" />
          <path d={`M1 0 L${l - 2} 0`} stroke={stem} strokeWidth="0.6" opacity="0.55" />
        </g>
      ))}
      {/* Two small olives */}
      <ellipse cx="70" cy="62" rx="4.2" ry="5.4" fill={tone === "ink" ? "#5d6b3f" : "#b89a5c"} opacity="0.9" />
      <ellipse cx="122" cy="40" rx="3.8" ry="5" fill={tone === "ink" ? "#5d6b3f" : "#b89a5c"} opacity="0.8" />
    </svg>
  )
}

/** A large, faint Hebrew letter used as a watermark behind a section */
export function LetterMark({ letter, className }: { letter: string; className?: string }) {
  return (
    <span aria-hidden="true" lang="he" className={cn("pointer-events-none select-none font-hebrew leading-none", className)}>
      {letter}
    </span>
  )
}

/** A pool of warm light */
export function GlowSpot({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("pointer-events-none absolute rounded-full bg-[radial-gradient(closest-side,rgba(229,195,138,0.28),rgba(229,195,138,0.08)_55%,transparent)]", className)} />
}

/** A few slow fireflies; still under prefers-reduced-motion */
export function Fireflies({ className, count = 7 }: { className?: string; count?: number }) {
  return (
    <span aria-hidden="true" className={cn("pointer-events-none absolute inset-0", className)}>
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className="lx-anim absolute rounded-full bg-[#ffe3ae] shadow-[0_0_10px_3px_rgba(255,214,150,0.55)]"
          style={{
            left: `${8 + ((i * 37) % 84)}%`,
            top: `${10 + ((i * 53) % 70)}%`,
            width: i % 3 === 0 ? 5 : 3,
            height: i % 3 === 0 ? 5 : 3,
            opacity: 0.5,
            animation: `lx-twinkle ${4 + (i % 4) * 1.3}s ease-in-out ${(i * 0.9) % 5}s infinite`,
          }}
        />
      ))}
    </span>
  )
}

/** The pause between two sections: a thread of gold, two sprigs and a letter under an arch */
export function SectionDivider({ letter, className, tone = "gold" }: { letter: string; className?: string; tone?: "gold" | "ink" }) {
  const line = tone === "ink" ? "rgba(138,106,51,0.45)" : "rgba(229,195,138,0.5)"
  return (
    <div aria-hidden="true" className={cn("pointer-events-none mx-auto flex max-w-[520px] items-center justify-center gap-2 px-6", className)}>
      <span className="h-px flex-1" style={{ background: `linear-gradient(90deg, transparent, ${line})` }} />
      <OliveSprig tone={tone} flip className="h-7 w-14 shrink-0" />
      <span
        lang="he"
        className={cn(
          "flex h-12 w-10 shrink-0 items-center justify-center rounded-t-[20px] rounded-b-[6px] border font-hebrew text-[22px]",
          tone === "ink" ? "border-[rgba(138,106,51,0.55)] text-[#7a5a26]" : "border-[rgba(229,195,138,0.6)] bg-[rgba(229,195,138,0.08)] text-[#F5E9D5] shadow-[0_0_24px_rgba(229,195,138,0.25)]",
        )}
      >
        {letter}
      </span>
      <OliveSprig tone={tone} className="h-7 w-14 shrink-0" />
      <span className="h-px flex-1" style={{ background: `linear-gradient(270deg, transparent, ${line})` }} />
    </div>
  )
}

/**
 * A personal route drawn as a fine golden path: from the first letter, through a few stations,
 * to a glowing goal. A metaphor only: it shows no real lessons or results.
 */
export function RouteMap({ className }: { className?: string }) {
  const stations: Array<[number, number, string]> = [[40, 168, "א"], [120, 118, "ב"], [208, 150, "ג"], [282, 86, "ד"]]
  return (
    <svg viewBox="0 0 380 210" className={cn("pointer-events-none", className)} aria-hidden="true">
      <defs>
        <radialGradient id="route-goal" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff3d6" />
          <stop offset="0.35" stopColor="#E5C38A" stopOpacity="0.8" />
          <stop offset="1" stopColor="#E5C38A" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Soft hills, so the route crosses a landscape */}
      <path d="M0 196 C60 170 110 186 170 176 C240 164 300 182 380 160 L380 210 L0 210 Z" fill="#1B4840" opacity="0.55" />
      <path d="M0 206 C80 190 150 202 230 192 C300 184 340 196 380 188 L380 210 L0 210 Z" fill="#78927B" opacity="0.18" />
      <path d="M40 168 C70 140 90 112 120 118 S180 168 208 150 S250 92 282 86 S330 50 348 40" fill="none" stroke="#E5C38A" strokeWidth="1.6" strokeDasharray="2 7" strokeLinecap="round" />
      {stations.map(([x, y, l]) => (
        <g key={l}>
          <circle cx={x} cy={y} r="15" fill="#0f3532" stroke="#E5C38A" strokeOpacity="0.8" />
          <text x={x} y={y + 6} textAnchor="middle" fontSize="16" fontFamily="var(--font-noto-hebrew), serif" fill="#F5E9D5">{l}</text>
        </g>
      ))}
      <circle cx="348" cy="40" r="30" fill="url(#route-goal)" />
      <path d="M348 28 L351.5 36.5 L360 40 L351.5 43.5 L348 52 L344.5 43.5 L336 40 L344.5 36.5 Z" fill="#fff3d6" />
      {/* Small olive leaves along the way */}
      {[[86, 150, -30], [168, 128, 40], [246, 128, -50], [318, 74, 30]].map(([x, y, r], i) => (
        <ellipse key={i} cx={x} cy={y} rx="7" ry="3" fill="#9bb08f" opacity="0.7" transform={`rotate(${r} ${x} ${y})`} />
      ))}
    </svg>
  )
}
