"use client"

import Link from "next/link"
import { ArrowRight, BookOpen, Check, Clock, List, Lock, Map as MapIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { usePref } from "@/components/shell/prefs"
import { FoxHop } from "./FoxHop"

export interface RouteLesson {
  id: string
  index: number
  title: string
  description: string | null
  level: string
  minutes: number | null
  /** current = the lesson to study now; closed = opens on a later class day */
  state: "done" | "current" | "open" | "closed"
  /** Only an open lesson is a link */
  open: boolean
  note: string | null
  /** «Прошли на уроке 21 декабря — повторите» */
  covered?: string | null
}

/**
 * The student's lessons as a route of portals, or as a plain list. The choice is remembered on this device.
 * Lessons that are not open yet stay visible, without a link, with the day they open.
 */
export function LessonRoute({ lessons, prefKey, defaultView }: { lessons: RouteLesson[]; prefKey: string; defaultView: "route" | "list" }) {
  const [view, setView] = usePref<"route" | "list">(prefKey, defaultView)

  if (lessons.length === 0) {
    return (
      <div className="flex flex-col items-center py-16 text-center">
        <BookOpen className="mb-4 h-12 w-12 text-lx-sand/50" strokeWidth={1.2} />
        <h2 className="text-h3 text-lx-text">Уроков пока нет</h2>
        <p className="mt-1 text-small text-lx-muted">Преподаватель ещё не назначил уроки</p>
      </div>
    )
  }

  return (
    <div>
      <div className="mx-auto mb-5 flex max-w-3xl justify-end">
        <div className="flex rounded-full border border-lx-cream/18 bg-lx-deep/45 p-1" role="group" aria-label="Вид">
          {([["route", "Маршрут", MapIcon], ["list", "Список", List]] as const).map(([v, label, Icon]) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              aria-pressed={view === v}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-small font-medium transition-colors",
                view === v ? "lx-btn-sand" : "text-lx-cream hover:bg-lx-cream/10",
              )}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>
      </div>
      {view === "route" ? <Route lessons={lessons} storeKey={`lx-fox-at:${prefKey}`} /> : <Rows lessons={lessons} />}
    </div>
  )
}

function Meta({ l }: { l: RouteLesson }) {
  return (
    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-label text-lx-muted">
      <span className="rounded-full border border-lx-cream/20 px-2 py-0.5 font-semibold text-lx-cream">{l.level}</span>
      {l.minutes ? <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {l.minutes} мин</span> : null}
      {l.state === "current" && <span className="font-semibold text-lx-sand">Сейчас</span>}
      {l.state === "done" && <span className="text-lx-glow">Пройден</span>}
    </span>
  )
}

function Badge({ l, size = 40 }: { l: RouteLesson; size?: number }) {
  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center rounded-full text-small font-bold tabular-nums",
        l.state === "current" && "lx-btn-sand shadow-[0_0_24px_rgba(246,220,170,0.55)]",
        l.state === "done" && "border border-lx-glow/50 bg-lx-teal/35 text-lx-glow",
        l.state === "open" && "border border-lx-cream/45 bg-[#0b3a3d] text-lx-cream",
        l.state === "closed" && "border border-lx-cream/18 bg-lx-deep/70 text-lx-muted",
      )}
      style={{ width: size, height: size }}
    >
      {l.state === "done" ? <Check className="h-4 w-4" /> : l.state === "closed" ? <Lock className="h-3.5 w-3.5" /> : l.index}
    </span>
  )
}

/* ---------- Route: a trail of portals, alternating sides on wide screens ---------- */

function Route({ lessons, storeKey }: { lessons: RouteLesson[]; storeKey: string }) {
  return (
    <div className="relative mx-auto max-w-3xl">
    <ol className="relative">
      {/* The trail */}
      <span aria-hidden="true" className="absolute inset-y-6 start-[27px] w-[3px] rounded-full bg-[linear-gradient(180deg,rgba(246,220,170,0.7),rgba(131,198,190,0.35)_60%,rgba(246,230,204,0.08))] md:start-1/2 md:-translate-x-1/2 rtl:md:translate-x-1/2" />
      {lessons.map((l, i) => {
        const left = i % 2 === 0
        const card = (
          <div
            className={cn(
              "lx-glass lx-rim group block p-4 transition-transform duration-200",
              l.open && "hover:-translate-y-0.5",
              l.state === "current" && "!border-[rgba(246,220,170,0.55)] shadow-[0_0_0_1px_rgba(246,220,170,0.25),0_18px_40px_rgba(2,16,19,0.45)]",
              l.state === "closed" && "opacity-65",
            )}
          >
            <p className="text-label font-semibold uppercase tracking-[0.16em] text-lx-sand/80">Урок {l.index}</p>
            <h3 className="mt-1 text-title leading-tight text-lx-text">{l.title}</h3>
            {l.covered && <p className="mt-1 text-small font-semibold text-lx-glow">{l.covered}</p>}
            {l.open ? (l.description && <p className="mt-1 line-clamp-2 text-small text-lx-muted">{l.description}</p>) : (
              <p className="mt-1 text-small text-lx-muted">{l.note}</p>
            )}
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <Meta l={l} />
              {l.open && <ArrowRight className="h-4 w-4 shrink-0 text-lx-cream/70 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />}
            </div>
          </div>
        )
        return (
          <li key={l.id} className="relative grid grid-cols-[56px_minmax(0,1fr)] items-center gap-3 py-2.5 md:grid-cols-[minmax(0,1fr)_72px_minmax(0,1fr)] md:gap-4">
            <div className={cn("col-start-2 row-start-1 md:row-start-1", left ? "md:col-start-1" : "md:col-start-3")}>
              {l.open ? (
                <Link href={`/student/lessons/${l.id}`} className="block" data-paw={l.state === "current" ? "" : undefined} aria-current={l.state === "current" ? "step" : undefined}>
                  {card}
                </Link>
              ) : (
                <div aria-disabled="true">{card}</div>
              )}
            </div>
            <div className="col-start-1 row-start-1 flex justify-center md:col-start-2">
              <Portal l={l} />
            </div>
          </li>
        )
      })}
    </ol>
    <FoxHop currentId={lessons.find((l) => l.state === "current")?.id ?? null} ids={lessons.map((l) => l.id)} storeKey={storeKey} />
    </div>
  )
}

/** A small stone arch with the lesson's number on the threshold */
function Portal({ l }: { l: RouteLesson }) {
  const lit = l.state === "current"
  return (
    <span data-portal={l.id} className="relative flex h-[60px] w-[56px] items-end justify-center">
      <svg viewBox="0 0 56 60" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id={`pg-${l.id}`} cx="0.5" cy="0.7" r="0.6">
            <stop offset="0" stopColor={lit ? "#fff1d4" : l.state === "done" ? "#9fd8cf" : "#2c5a57"} stopOpacity={lit ? 1 : 0.7} />
            <stop offset="1" stopColor={lit ? "#f0b878" : "#10494b"} stopOpacity="0" />
          </radialGradient>
        </defs>
        <path d="M8 58 V26 A20 20 0 0 1 48 26 V58" fill={`url(#pg-${l.id})`} />
        <path d="M8 58 V26 A20 20 0 0 1 48 26 V58" fill="none" stroke={l.state === "closed" ? "#5d6f69" : "#d9c9a6"} strokeWidth="5" strokeLinecap="round" opacity={l.state === "closed" ? 0.6 : 1} />
      </svg>
      <span className="relative mb-1.5"><Badge l={l} size={30} /></span>
    </span>
  )
}

/* ---------- List ---------- */

function Rows({ lessons }: { lessons: RouteLesson[] }) {
  return (
    <ul className="mx-auto max-w-3xl space-y-2.5">
      {lessons.map((l) => {
        const inner = (
          <div className={cn(
            "lx-glass flex items-center gap-4 p-4 transition-colors",
            l.open ? "hover:border-lx-cream/35" : "opacity-60",
            l.state === "current" && "!border-[rgba(246,220,170,0.5)]",
          )}>
            <Badge l={l} />
            <div className="min-w-0 flex-1">
              <Meta l={l} />
              <p className="mt-1 truncate text-body font-medium text-lx-text">{l.index}. {l.title}</p>
              {l.covered && <p className="mt-0.5 text-label font-semibold text-lx-glow">{l.covered}</p>}
              {l.open ? (l.description && <p className="mt-0.5 line-clamp-1 text-label text-lx-muted">{l.description}</p>) : (
                <p className="mt-0.5 text-label text-lx-muted">{l.note}</p>
              )}
            </div>
            {l.open && <ArrowRight className="h-4 w-4 shrink-0 text-lx-cream/70 rtl:rotate-180" />}
          </div>
        )
        return (
          <li key={l.id}>
            {l.open ? <Link href={`/student/lessons/${l.id}`} className="block">{inner}</Link> : <div aria-disabled="true">{inner}</div>}
          </li>
        )
      })}
    </ul>
  )
}
