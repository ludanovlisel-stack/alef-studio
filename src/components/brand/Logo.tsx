import Link from "next/link"
import { cn } from "@/lib/utils"

/** The star-and-orbit emblem of LexIvrit, drawn in fine sand lines */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" fill="none" stroke="currentColor">
      <circle cx="32" cy="32" r="13" strokeWidth="1.4" />
      <path d="M32 9 L51.9 43.5 L12.1 43.5 Z" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M32 55 L12.1 20.5 L51.9 20.5 Z" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M32 1 L32 9 M32 55 L32 63 M1 32 L9 32 M55 32 L63 32" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M10 10 L15 15 M49 49 L54 54 M54 10 L49 15 M10 54 L15 49" strokeWidth="1" strokeLinecap="round" opacity="0.7" />
      <circle cx="32" cy="32" r="2.2" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function Logo({ href = "/", className, compact }: { href?: string; className?: string; compact?: boolean }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5 rounded-xl text-lx-sand", className)} aria-label="LexIvrit · Студия иврита — на главную">
      <LogoMark className="h-10 w-10 shrink-0 drop-shadow-[0_0_8px_rgba(223,189,145,0.45)] transition-transform duration-500 group-hover:rotate-[30deg]" />
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[30px] font-semibold text-lx-cream [font-size-adjust:none]">LexIvrit</span>
          <span className="mt-1 text-[9.5px] font-semibold uppercase tracking-[0.34em] text-lx-sand">Студия иврита</span>
        </span>
      )}
    </Link>
  )
}
