import { cn } from "@/lib/utils"

/*
 * Small drawn vignettes in the LexIvrit palette. Stand-ins until the painted card images arrive
 * (public/scenes/route-*.webp); decorative, so always aria-hidden.
 */

export type VignetteKind = "arches" | "stairs" | "cube" | "city" | "scroll" | "books"

export function RouteVignette({ kind, className }: { kind: VignetteKind; className?: string }) {
  const id = `v-${kind}`
  return (
    <svg viewBox="0 0 320 140" preserveAspectRatio="xMidYMid slice" className={cn("h-full w-full", className)} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={kind === "city" ? "#3d6f73" : "#1d5a5c"} />
          <stop offset="0.55" stopColor={kind === "city" ? "#e2a28f" : "#4f8580"} />
          <stop offset="1" stopColor={kind === "city" ? "#f6cf9f" : "#0d3e41"} />
        </linearGradient>
        <radialGradient id={`${id}-glow`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff1d4" />
          <stop offset="0.4" stopColor="#f6c98f" stopOpacity="0.7" />
          <stop offset="1" stopColor="#f6c98f" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-stone`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e4d6b6" />
          <stop offset="1" stopColor="#7b7a68" />
        </linearGradient>
        <filter id={`${id}-b`}><feGaussianBlur stdDeviation="3" /></filter>
      </defs>
      <rect width="320" height="140" fill={`url(#${id}-sky)`} />

      {kind === "arches" && (
        <g>
          <circle cx="160" cy="80" r="70" fill={`url(#${id}-glow)`} />
          {[0, 1, 2, 3].map((i) => {
            const w = 260 - i * 56, h = 150 - i * 30, x = 160 - w / 2, y = 140 - h
            return (
              <path key={i} d={`M${x} 140 L${x} ${y + w / 2.6} A${w / 2} ${w / 2.6} 0 0 1 ${x + w} ${y + w / 2.6} L${x + w} 140`}
                fill="none" stroke={`url(#${id}-stone)`} strokeWidth={16 - i * 3} opacity={1 - i * 0.12} />
            )
          })}
          <path d="M120 140 L200 140 L170 96 L150 96 Z" fill="#f3d3a3" opacity="0.35" />
        </g>
      )}

      {kind === "stairs" && (
        <g>
          <ellipse cx="80" cy="40" rx="70" ry="14" fill="#f1b7a4" opacity="0.5" filter={`url(#${id}-b)`} />
          <ellipse cx="250" cy="30" rx="60" ry="10" fill="#f6d7bd" opacity="0.55" filter={`url(#${id}-b)`} />
          {Array.from({ length: 9 }, (_, i) => (
            <g key={i}>
              <rect x={60 + i * 24} y={118 - i * 11} width="34" height="7" rx="2" fill={`url(#${id}-stone)`} />
              <rect x={60 + i * 24} y={125 - i * 11} width="34" height="3" fill="#ffd796" opacity="0.6" filter={`url(#${id}-b)`} />
            </g>
          ))}
        </g>
      )}

      {kind === "cube" && (
        <g>
          <circle cx="170" cy="70" r="66" fill={`url(#${id}-glow)`} opacity="0.8" />
          <rect x="130" y="112" width="80" height="18" rx="3" fill="#56655d" />
          <g transform="rotate(-8 170 70)">
            <rect x="136" y="34" width="68" height="68" rx="8" fill={`url(#${id}-stone)`} />
            <text x="170" y="86" textAnchor="middle" fontSize="46" fontFamily="var(--font-noto-hebrew), serif" fontWeight="600" fill="#ffd28a">א</text>
          </g>
          <g transform="rotate(12 92 58)"><rect x="76" y="44" width="30" height="30" rx="4" fill={`url(#${id}-stone)`} opacity="0.8" /></g>
          <g transform="rotate(-14 252 48)"><rect x="240" y="36" width="24" height="24" rx="4" fill={`url(#${id}-stone)`} opacity="0.7" /></g>
        </g>
      )}

      {kind === "city" && (
        <g>
          <circle cx="250" cy="98" r="40" fill="#fff1d4" opacity="0.4" filter={`url(#${id}-b)`} />
          <path d="M0 140 L0 112 L30 112 L30 100 L52 100 L52 108 L84 108 L84 92 L96 86 L108 92 L108 104 L140 104 L140 96 L150 96 L150 84 L156 78 L162 84 L162 96 L196 96 L196 104 L214 104 C214 84 252 84 252 104 L274 104 L274 98 L300 98 L300 110 L320 110 L320 140 Z" fill="#3b3a36" />
          <path d="M214 104 C214 84 252 84 252 104 Z" fill="#d5a65c" />
          {[18, 44, 70, 120, 178, 230, 286].map((x) => <rect key={x} x={x} y="118" width="3" height="5" fill="#ffd796" />)}
        </g>
      )}

      {kind === "scroll" && (
        <g>
          <circle cx="160" cy="70" r="70" fill={`url(#${id}-glow)`} opacity="0.6" />
          <rect x="96" y="40" width="128" height="68" rx="6" fill="#efe0bf" />
          <rect x="88" y="34" width="14" height="80" rx="7" fill="#c9a874" />
          <rect x="218" y="34" width="14" height="80" rx="7" fill="#c9a874" />
          {[54, 66, 78, 90].map((y) => <rect key={y} x="112" y={y} width={y === 90 ? 60 : 96} height="3" rx="1.5" fill="#a58a63" opacity="0.6" />)}
        </g>
      )}

      {kind === "books" && (
        <g>
          <circle cx="160" cy="70" r="70" fill={`url(#${id}-glow)`} opacity="0.6" />
          {[0, 1, 2].map((i) => (
            <rect key={i} x={100 + i * 6} y={98 - i * 18} width={120 - i * 12} height="16" rx="3" fill={["#5b3b2a", "#2f5148", "#6b4b33"][i]} stroke="#d9b67f" strokeOpacity="0.6" />
          ))}
        </g>
      )}
    </svg>
  )
}

/** The glass coin with a letter inside orbits: the emblem of the individual programme */
export function ProgramOrb({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 260 180" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="orb-face" cx="0.4" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#f4fbf6" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#83c6be" stopOpacity="0.25" />
          <stop offset="1" stopColor="#10494b" stopOpacity="0.5" />
        </radialGradient>
        <linearGradient id="orb-ring" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f6dcaa" stopOpacity="0.2" />
          <stop offset="0.5" stopColor="#ffe6b8" />
          <stop offset="1" stopColor="#f6dcaa" stopOpacity="0.2" />
        </linearGradient>
        <filter id="orb-glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <ellipse cx="130" cy="92" rx="118" ry="40" fill="none" stroke="url(#orb-ring)" strokeWidth="2.5" transform="rotate(-14 130 92)" filter="url(#orb-glow)" />
      <g transform="rotate(-20 130 88)">
        <ellipse cx="130" cy="88" rx="66" ry="58" fill="url(#orb-face)" stroke="#f6e1b8" strokeOpacity="0.85" strokeWidth="3" />
        <ellipse cx="130" cy="88" rx="56" ry="48" fill="none" stroke="#f6e1b8" strokeOpacity="0.35" />
        <rect x="104" y="62" width="52" height="52" rx="8" fill="#b9ad92" opacity="0.65" transform="rotate(10 130 88)" />
        <text x="130" y="108" textAnchor="middle" fontSize="46" fontFamily="var(--font-noto-hebrew), serif" fontWeight="600" fill="#ffd796" filter="url(#orb-glow)">א</text>
      </g>
      <ellipse cx="130" cy="92" rx="100" ry="26" fill="none" stroke="url(#orb-ring)" strokeWidth="1.5" transform="rotate(18 130 92)" />
      {[[30, 60], [226, 120], [200, 40], [60, 140]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 2 ? 2 : 3} fill="#ffe6b8" filter="url(#orb-glow)" />)}
    </svg>
  )
}

/** A brass lantern with a warm flame, set beside the fox */
export function Lantern({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 130" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="lantern-light" cx="0.5" cy="0.55" r="0.5">
          <stop offset="0" stopColor="#fff3d0" />
          <stop offset="0.45" stopColor="#ffc46e" stopOpacity="0.85" />
          <stop offset="1" stopColor="#ff9a3c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="lantern-brass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5a3d1d" />
          <stop offset="0.5" stopColor="#c89a55" />
          <stop offset="1" stopColor="#4a3218" />
        </linearGradient>
      </defs>
      <circle cx="40" cy="78" r="40" fill="url(#lantern-light)" opacity="0.7" />
      <path d="M30 14 A10 10 0 0 1 50 14" fill="none" stroke="url(#lantern-brass)" strokeWidth="3" />
      <path d="M22 30 L58 30 L52 20 L28 20 Z" fill="url(#lantern-brass)" />
      <rect x="24" y="30" width="32" height="62" rx="3" fill="#ffd48a" opacity="0.55" />
      <ellipse cx="40" cy="66" rx="7" ry="14" fill="#fff6dc" />
      <g stroke="url(#lantern-brass)" strokeWidth="3">
        <line x1="24" y1="30" x2="24" y2="92" /><line x1="56" y1="30" x2="56" y2="92" /><line x1="40" y1="30" x2="40" y2="92" strokeWidth="1.5" />
        <line x1="24" y1="52" x2="56" y2="52" strokeWidth="1.5" /><line x1="24" y1="72" x2="56" y2="72" strokeWidth="1.5" />
      </g>
      <path d="M18 92 L62 92 L58 104 L22 104 Z" fill="url(#lantern-brass)" />
    </svg>
  )
}
