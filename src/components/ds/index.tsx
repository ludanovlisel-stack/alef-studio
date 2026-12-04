"use client"

import Link from "next/link"
import { useId } from "react"
import { ChevronRight, Search, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

/* ---------- Buttons ---------- */

export function IconButton({
  label, icon: Icon, onClick, href, tone = "light", className,
}: {
  label: string
  icon: LucideIcon
  onClick?: () => void
  href?: string
  tone?: "light" | "dark" | "ghost"
  className?: string
}) {
  const cls = cn(
    "ds-press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ink/40",
    tone === "dark" && "bg-ink text-white hover:bg-ink-hover",
    tone === "light" && "bg-surface text-ink hover:bg-white/80",
    tone === "ghost" && "text-ink-2 hover:bg-surface hover:text-ink",
    className,
  )
  const inner = <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
  if (href) return <Link href={href} aria-label={label} title={label} className={cls}>{inner}</Link>
  return <button type="button" aria-label={label} title={label} onClick={onClick} className={cls}>{inner}</button>
}

/* ---------- Search & filters ---------- */

export function SearchBar({
  value, onChange, placeholder = "Поиск", label = "Поиск",
}: { value: string; onChange: (v: string) => void; placeholder?: string; label?: string }) {
  return (
    <form role="search" onSubmit={(e) => e.preventDefault()} className="flex h-11 items-center gap-2 rounded-full bg-surface ps-4 pe-1">
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-3"
      />
      <button type="submit" aria-label={label} className="ds-press flex h-9 w-9 items-center justify-center rounded-full bg-ink text-white hover:bg-ink-hover">
        <Search className="h-4 w-4" strokeWidth={2} />
      </button>
    </form>
  )
}

export function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "ds-press inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium",
        active ? "bg-ink text-white" : "border border-line text-ink-2 hover:border-ink-3 hover:text-ink",
      )}
    >
      {children}
    </button>
  )
}

export function SegmentedControl<T extends string>({
  options, value, onChange, tone = "nested",
}: {
  options: Array<{ value: T; label: string }>
  value: T
  onChange: (v: T) => void
  tone?: "nested" | "neutral"
}) {
  return (
    <div role="tablist" className="flex gap-1.5 overflow-x-auto no-scrollbar">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "ds-press h-9 shrink-0 rounded-full px-4 text-[13px] font-medium",
            value === o.value ? "bg-ink text-white" : tone === "nested" ? "bg-nested text-ink hover:bg-white/70" : "bg-neutral-soft text-ink hover:bg-line",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/* ---------- Panels ---------- */

export function PanelHeader({
  title, subtitle, action,
}: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="truncate text-[19px] font-medium tracking-[-0.02em] text-ink">{title}</h2>
        {subtitle && <p className="mt-0.5 truncate text-xs text-ink-2">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-8 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-neutral-soft text-ink-2">
        <Icon className="h-5 w-5" strokeWidth={1.75} />
      </span>
      <p className="text-sm font-medium text-ink">{title}</p>
      {text && <p className="max-w-xs text-xs text-ink-2">{text}</p>}
      {action}
    </div>
  )
}

/* ---------- Topic & lesson items ---------- */

export function TopicPill({
  title, subtitle, color, href, icon: Icon, trailing, disabled,
}: {
  title: string
  subtitle?: string
  color: string
  href?: string
  icon: LucideIcon
  trailing?: React.ReactNode
  disabled?: boolean
}) {
  const body = (
    <>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/55 text-ink">
        <Icon className="h-[17px] w-[17px]" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium leading-tight text-ink">{title}</span>
        {subtitle && <span className="mt-0.5 block truncate text-xs text-ink-2">{subtitle}</span>}
      </span>
      {trailing ?? (href && !disabled ? <ChevronRight className="h-4 w-4 shrink-0 text-ink-2 rtl:rotate-180" /> : null)}
    </>
  )
  const cls = cn(
    "flex min-h-[58px] items-center gap-3 rounded-[28px] py-2 ps-2 pe-4 transition-[filter,transform] duration-150",
    href && !disabled && "ds-press hover:brightness-[1.03]",
    disabled && "opacity-60",
  )
  if (href && !disabled) return <Link href={href} className={cls} style={{ backgroundColor: color }}>{body}</Link>
  return <div className={cls} style={{ backgroundColor: color }} aria-disabled={disabled || undefined}>{body}</div>
}

export function LessonItem({
  title, subtitle, meta, active, href, icon: Icon, onClick, disabled,
}: {
  title: React.ReactNode
  subtitle?: string
  meta?: React.ReactNode
  active?: boolean
  href?: string
  icon: LucideIcon
  onClick?: () => void
  disabled?: boolean
}) {
  const body = (
    <>
      <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", active ? "bg-ink text-white" : "bg-white/60 text-ink")}>
        <Icon className="h-4 w-4" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1 text-start">
        <span className="block truncate text-[13.5px] font-medium leading-tight text-ink">{title}</span>
        {subtitle && <span className="mt-0.5 block truncate text-[11.5px] text-ink-2">{subtitle}</span>}
      </span>
      {meta && <span className="shrink-0 text-xs font-medium tabular-nums text-ink-2">{meta}</span>}
    </>
  )
  const cls = cn(
    "ds-press flex min-h-[52px] w-full items-center gap-3 rounded-[22px] py-1.5 ps-1.5 pe-4",
    active ? "bg-surface shadow-[var(--ds-card-shadow)]" : "bg-nested hover:bg-white/60",
    disabled && "pointer-events-none opacity-55",
  )
  if (href && !disabled) return <Link href={href} className={cls} aria-current={active ? "true" : undefined}>{body}</Link>
  return <button type="button" onClick={onClick} className={cls} aria-pressed={active} disabled={disabled}>{body}</button>
}

/* ---------- Course card ---------- */

export function CourseCard({
  title, description, stats, progress, action, href,
}: {
  title: string
  description?: string
  stats: Array<{ label: string; value: string | number }>
  progress?: number
  action?: React.ReactNode
  href?: string
}) {
  return (
    <section className="relative overflow-hidden rounded-[22px] bg-course p-4 pb-5">
      <div className="relative z-10 flex items-start justify-between gap-2">
        <div className="min-w-0">
          {href ? (
            <Link href={href} className="block text-[19px] font-medium leading-tight tracking-[-0.02em] text-ink hover:underline">{title}</Link>
          ) : (
            <h3 className="text-[19px] font-medium leading-tight tracking-[-0.02em] text-ink">{title}</h3>
          )}
          {description && <p className="mt-1 line-clamp-2 max-w-[85%] text-xs leading-snug text-ink-2">{description}</p>}
        </div>
        {action}
      </div>

      <div className="relative z-10 mt-4 flex min-h-[124px] items-end gap-2">
        <div className="flex min-w-[104px] flex-col gap-2 rounded-[18px] bg-white/45 p-3 backdrop-blur-[2px]">
          {stats.map((s) => (
            <div key={s.label}>
              <p className="text-[11px] text-ink-2">{s.label}</p>
              <p className="text-[26px] font-medium leading-none tracking-[-0.03em] text-ink tabular-nums">{s.value}</p>
            </div>
          ))}
          {progress !== undefined && (
            <div>
              <p className="mb-1 flex justify-between gap-2 text-[11px] text-ink-2">
                <span>Пройдено</span>
                <span className="tabular-nums">{Math.round(progress)}%</span>
              </p>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/70" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100} aria-label="Пройдено уроков">
                <div className="h-full rounded-full bg-ink transition-[width] duration-300" style={{ width: `${Math.max(3, progress)}%` }} />
              </div>
            </div>
          )}
        </div>
      </div>

      <CourseIllustration className="pointer-events-none absolute -bottom-4 end-[-14px] h-[190px] w-[210px]" />
    </section>
  )
}

// Matte, softly lit abstract composition: a milky Hebrew letter on lavender and powder forms
export function CourseIllustration({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "")
  return (
    <svg viewBox="0 0 220 200" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-a`} cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#f3eff8" />
          <stop offset="55%" stopColor="#b9add0" />
          <stop offset="100%" stopColor="#8f82a8" />
        </radialGradient>
        <radialGradient id={`${id}-b`} cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#fbf1f1" />
          <stop offset="60%" stopColor="#dcc4c7" />
          <stop offset="100%" stopColor="#b99ca1" />
        </radialGradient>
        <linearGradient id={`${id}-c`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#e2dceb" />
        </linearGradient>
        <linearGradient id={`${id}-d`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#cfc6dd" />
          <stop offset="100%" stopColor="#a69ab9" />
        </linearGradient>
        <filter id={`${id}-s`} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#4a3f5c" floodOpacity="0.22" />
        </filter>
      </defs>
      <ellipse cx="128" cy="186" rx="82" ry="9" fill="#5b4f6e" opacity="0.14" />
      <rect x="44" y="104" width="86" height="62" rx="18" fill={`url(#${id}-d)`} filter={`url(#${id}-s)`} transform="rotate(-10 87 135)" />
      <circle cx="150" cy="96" r="52" fill={`url(#${id}-a)`} filter={`url(#${id}-s)`} />
      <circle cx="82" cy="78" r="24" fill={`url(#${id}-b)`} filter={`url(#${id}-s)`} />
      <circle cx="188" cy="158" r="16" fill={`url(#${id}-b)`} filter={`url(#${id}-s)`} />
      <text
        x="150" y="122" textAnchor="middle" fontSize="78"
        fontFamily="var(--font-noto-hebrew), sans-serif" fontWeight="600"
        fill={`url(#${id}-c)`} filter={`url(#${id}-s)`}
      >
        א
      </text>
    </svg>
  )
}
