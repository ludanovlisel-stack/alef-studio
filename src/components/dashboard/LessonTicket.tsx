"use client"

import { useState, useSyncExternalStore, useTransition } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CalendarDays, Clock, MessageCircle, Video, X } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { canCancelAt, countdownLabel, joinOpen, JOIN_MINUTES_BEFORE } from "@/lib/lesson-ticket"
import { cancelBookedLesson } from "@/server/actions/booking"
import { useViewerTimeZone } from "@/lib/use-viewer-time-zone"

export interface TicketEvent {
  id: string
  iso: string
  endIso: string
  title: string
  /** The teacher's permanent lesson link; no button without it */
  joinUrl: string | null
  cancelHours: number
}

// One shared clock for the page: ticks every 20 seconds while a card is on screen.
// The server renders with 0, so nothing time-dependent is guessed before the browser knows the time.
let clock = typeof window === "undefined" ? 0 : Date.now()
function subscribeClock(onTick: () => void) {
  const tick = () => { clock = Date.now(); onTick() }
  tick()
  const t = setInterval(tick, 20_000)
  return () => clearInterval(t)
}
export function useNow() {
  return useSyncExternalStore(subscribeClock, () => clock, () => 0)
}

export function LessonTicket({ event, teacherName }: { event: TicketEvent; teacherName: string | null }) {
  const now = useNow()
  const router = useRouter()
  const [asking, setAsking] = useState(false)
  const [pending, startTransition] = useTransition()
  const timeZone = useViewerTimeZone()

  const start = new Date(event.iso)
  const end = new Date(event.endIso)
  const startMs = start.getTime()
  const endMs = end.getTime()
  const known = now > 0
  const live = known && joinOpen(startMs, endMs, now)
  const canCancel = known && canCancelAt(startMs, now, event.cancelHours)
  const started = known && now >= startMs

  // In the viewer's own time zone (the server alone would print UTC)
  const hm = (d: Date) => d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone })
  const weekday = start.toLocaleDateString("ru-RU", { weekday: "long", timeZone })
  const month = start.toLocaleDateString("ru-RU", { month: "long", day: "numeric", timeZone }).replace(/^\d+\s*/, "")

  function cancel() {
    startTransition(async () => {
      const r = await cancelBookedLesson(event.id)
      if (r.success) {
        toast.success("Урок отменён, преподаватель получит уведомление")
        setAsking(false)
        router.refresh()
      } else {
        toast.error(r.error)
      }
    })
  }

  return (
    <section
      aria-label="Следующий урок"
      className="lx-glass lx-rim relative mt-4 overflow-hidden p-0"
    >
      <div className="flex flex-col sm:flex-row">
        {/* Stub: the date, like the torn-off part of a ticket */}
        <div className="relative flex shrink-0 items-center gap-4 bg-[linear-gradient(160deg,rgba(246,230,204,0.16),rgba(223,189,145,0.05))] px-6 py-5 sm:w-[190px] sm:flex-col sm:items-start sm:justify-center sm:gap-1">
          <span className="text-[13px] uppercase tracking-[0.14em] text-lx-sand">Следующий урок</span>
          <span className="font-display text-[56px] font-semibold leading-none text-lx-text [font-size-adjust:none]">
            {start.toLocaleDateString("ru-RU", { day: "numeric", timeZone })}
          </span>
          <span className="text-[15px] leading-tight text-lx-cream">
            {month}
            <span className="block text-lx-muted first-letter:uppercase">{weekday}</span>
          </span>
        </div>

        {/* Perforation between the stub and the ticket */}
        <div aria-hidden="true" className="relative hidden w-0 sm:block">
          <span className="absolute -start-3 -top-3 h-6 w-6 rounded-full bg-lx-bg" />
          <span className="absolute -bottom-3 -start-3 h-6 w-6 rounded-full bg-lx-bg" />
          <span className="absolute inset-y-4 start-0 border-s-2 border-dashed border-lx-cream/28" />
        </div>
        <div aria-hidden="true" className="mx-5 border-t-2 border-dashed border-lx-cream/28 sm:hidden" />

        <div className="flex min-w-0 flex-1 flex-col gap-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-start gap-4">
            <div className="min-w-0 flex-1 basis-[240px]">
              <h2 className="truncate text-h3 leading-tight text-lx-text sm:text-[32px]">{event.title}</h2>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px] text-lx-cream">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-lx-sand" aria-hidden="true" />
                  <span>{hm(start)}–{hm(end)}</span>
                </span>
                {known && (
                  <span
                    className={cn(
                      "inline-flex h-7 items-center rounded-full px-3 text-[13px] font-semibold",
                      started ? "bg-lx-glow/20 text-lx-glow" : "bg-lx-sand/16 text-lx-sand",
                    )}
                  >
                    {countdownLabel(startMs, endMs, now)}
                  </span>
                )}
              </p>
            </div>
            {teacherName && (
              <div className="flex items-center gap-3">
                <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full ring-2 ring-lx-sand/55">
                  <Image src="/teacher-lisel-round.jpg" alt="" fill sizes="48px" className="object-cover" />
                </span>
                <span className="text-small leading-tight">
                  <span className="block text-lx-muted">Преподаватель</span>
                  <span className="block text-lx-text">{teacherName}</span>
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {event.joinUrl && live ? (
              <a
                href={event.joinUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-paw
                className="lx-btn-sand inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold"
              >
                <Video className="h-4 w-4" aria-hidden="true" /> Перейти на урок
              </a>
            ) : event.joinUrl && known ? (
              <span className="inline-flex min-h-12 items-center gap-2 rounded-full border border-lx-cream/25 px-5 py-2 text-small text-lx-muted">
                <Video className="h-4 w-4 shrink-0" aria-hidden="true" /> Вход откроется за {JOIN_MINUTES_BEFORE} мин до начала
              </span>
            ) : null}

            {!started && known && (canCancel ? (
              asking ? (
                <span className="inline-flex flex-wrap items-center gap-2 rounded-full bg-lx-deep/45 py-1.5 pe-1.5 ps-4 text-small text-lx-cream">
                  Отменить этот урок?
                  <button type="button" onClick={cancel} disabled={pending} className="h-9 rounded-full bg-lx-cream/14 px-4 font-semibold text-lx-text hover:bg-lx-cream/22 disabled:opacity-60">
                    {pending ? "Отменяю…" : "Да, отменить"}
                  </button>
                  <button type="button" onClick={() => setAsking(false)} disabled={pending} aria-label="Не отменять" className="flex h-9 w-9 items-center justify-center rounded-full text-lx-muted hover:bg-lx-cream/10">
                    <X className="h-4 w-4" />
                  </button>
                </span>
              ) : (
                <button type="button" onClick={() => setAsking(true)} className="lx-btn-ghost inline-flex h-12 items-center rounded-full px-5 text-[15px]">
                  Не смогу
                </button>
              )
            ) : (
              <Link href="/student/messages" className="lx-btn-ghost inline-flex h-12 items-center gap-2 rounded-full px-5 text-small">
                <MessageCircle className="h-4 w-4 text-lx-sand" aria-hidden="true" /> Не сможете? Напишите преподавателю
              </Link>
            ))}

            <Link href="/student/calendar" className="ms-auto inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[13px] text-lx-muted hover:text-lx-cream">
              <CalendarDays className="h-4 w-4" aria-hidden="true" /> Все занятия
            </Link>
          </div>

          <p className="text-[12.5px] leading-snug text-lx-muted">
            Перенос без списания урока — если нажать «Не смогу» не позже чем за {event.cancelHours} часа до начала.
          </p>
        </div>
      </div>
    </section>
  )
}
