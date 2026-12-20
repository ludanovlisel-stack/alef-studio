export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { Calendar, Clock, ChevronLeft, ChevronRight } from "lucide-react"
import { BookingPicker } from "@/components/calendar/BookingPicker"
import { LocalTime } from "@/components/calendar/LocalTime"
import { BOOKING } from "@/server/services/booking"
import { StudentPackageCard } from "@/components/student/StudentPackageCard"

export const metadata = { title: "Мой календарь" }

const EVENT_LABELS: Record<string, { label: string; color: string }> = {
  LESSON: { label: "Урок", color: "bg-violet-100 text-violet-700" },
  MAKEUP: { label: "Замена", color: "bg-violet-100 text-violet-700" },
  TRIAL: { label: "Пробный", color: "bg-violet-100 text-violet-700" },
  HOMEWORK_DUE: { label: "Дедлайн ДЗ", color: "bg-orange-100 text-orange-700" },
  TEST: { label: "Тест", color: "bg-blue-100 text-blue-700" },
  OTHER: { label: "Другое", color: "bg-gray-100 text-gray-700" },
}

const MONTH_NAMES = [
  "Январь","Февраль","Март","Апрель","Май","Июнь",
  "Июль","Август","Сентябрь","Октябрь","Ноябрь","Декабрь",
]
// The week starts on Sunday, as in Israel
const DAY_NAMES = ["Вс","Пн","Вт","Ср","Чт","Пт","Сб"]

interface Props {
  searchParams: Promise<{ y?: string; m?: string; day?: string }>
}

export default async function StudentCalendarPage({ searchParams }: Props) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const student = await db.studentProfile.findUnique({ where: { userId: session.user.id } })
  if (!student) redirect("/student/setup")

  const sp = await searchParams
  const now = new Date()
  // Without ?y=&m= (the sidebar link) the current month; anything out of range falls back too
  const y = parseInt(sp.y ?? "", 10)
  const m = parseInt(sp.m ?? "", 10)
  const year = y >= 2000 && y <= 2100 ? y : now.getFullYear()
  const month = m >= 0 && m <= 11 ? m : now.getMonth()   // 0-based

  // A date clicked in the month grid opens that day in the booking block
  const pickedDay = /^d{4}-d{2}-d{2}$/.test(sp.day ?? "") ? sp.day : undefined
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const lastBookable = new Date(todayStart.getTime() + BOOKING.horizonDays * 86_400_000)
  const pad = (n: number) => String(n).padStart(2, "0")

  const startOfMonth = new Date(year, month, 1)
  const endOfMonth = new Date(year, month + 1, 0, 23, 59, 59)

  const events = await db.calendarEvent.findMany({
    where: {
      studentId: student.id,
      status: { not: "CANCELLED" },
      startAt: { gte: startOfMonth, lte: endOfMonth },
    },
    orderBy: { startAt: "asc" },
  })

  // Build grid
  const firstDay = startOfMonth.getDay() // 0=Sun
  // Sunday-start week, as in Israel
  const startOffset = firstDay
  const daysInMonth = endOfMonth.getDate()

  // Events by day
  const eventsByDay = new Map<number, typeof events>()
  for (const ev of events) {
    const d = new Date(ev.startAt).getDate()
    if (!eventsByDay.has(d)) eventsByDay.set(d, [])
    eventsByDay.get(d)!.push(ev)
  }

  const prevMonth = month === 0 ? 11 : month - 1
  const prevYear  = month === 0 ? year - 1 : year
  const nextMonth = month === 11 ? 0 : month + 1
  const nextYear  = month === 11 ? year + 1 : year

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Мой календарь</h1>
        <p className="text-small text-muted-foreground mt-1">Запись на уроки, расписание и дедлайны</p>
      </div>

      <StudentPackageCard studentId={student.id} className="mb-6" />

      <div className="mb-8">
        <BookingPicker initialDay={pickedDay} />
      </div>

      {/* Month nav */}
      <div className="flex items-center justify-between mb-5">
        <a aria-label="Предыдущий месяц"
          href={`?y=${prevYear}&m=${prevMonth}`}
          className="p-2 rounded-chip hover:bg-muted transition-colors"
        >
          <ChevronLeft className="w-5 h-5 rtl:-scale-x-100" />
        </a>
        <h2 className="text-lead font-semibold">
          {MONTH_NAMES[month]} {year}
        </h2>
        <a aria-label="Следующий месяц"
          href={`?y=${nextYear}&m=${nextMonth}`}
          className="p-2 rounded-chip hover:bg-muted transition-colors"
        >
          <ChevronRight className="w-5 h-5 rtl:-scale-x-100" />
        </a>
      </div>

      <p className="text-label text-muted-foreground mb-2">Нажмите на число, чтобы записаться на урок в этот день.</p>

      {/* Grid header */}
      <div className="grid grid-cols-7 mb-1">
        {DAY_NAMES.map((d) => (
          <div key={d} className="text-center text-label font-medium text-muted-foreground py-2">
            {d}
          </div>
        ))}
      </div>

      {/* Grid days */}
      <div className="grid grid-cols-7 gap-1">
        {/* Empty cells */}
        {Array.from({ length: startOffset }).map((_, i) => (
          <div key={`e-${i}`} className="min-h-[60px]" />
        ))}

        {/* Day cells */}
        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
          const dayEvents = eventsByDay.get(day) ?? []
          const isToday =
            day === now.getDate() && month === now.getMonth() && year === now.getFullYear()
          const date = new Date(year, month, day)
          const bookable = date >= todayStart && date <= lastBookable
          const Cell = bookable ? "a" : "div"

          return (
            <Cell
              key={day}
              {...(bookable ? { href: `?y=${year}&m=${month}&day=${year}-${pad(month + 1)}-${pad(day)}#book`, title: "Записаться на этот день" } : {})}
              className={`block min-h-[60px] p-1.5 rounded-chip border transition-colors ${bookable ? "cursor-pointer hover:border-primary/60 hover:bg-primary/5 " : ""}${
                isToday
                  ? "border-primary bg-primary/5"
                  : dayEvents.length > 0
                  ? "border-border bg-card"
                  : "border-transparent"
              }`}
            >
              <div
                className={`text-label font-medium mb-1 w-6 h-6 flex items-center justify-center rounded-full ${
                  isToday ? "bg-primary text-primary-foreground" : "text-foreground"
                }`}
              >
                {day}
              </div>
              {dayEvents.slice(0, 2).map((ev) => {
                const cfg = EVENT_LABELS[ev.type] ?? EVENT_LABELS.OTHER
                return (
                  <div
                    key={ev.id}
                    className={`text-label leading-tight px-1.5 py-0.5 rounded mb-0.5 truncate font-medium ${cfg.color}`}
                    title={ev.title}
                  >
                    {ev.title}
                  </div>
                )
              })}
              {dayEvents.length > 2 && (
                <div className="text-label text-muted-foreground px-1">+{dayEvents.length - 2}</div>
              )}
            </Cell>
          )
        })}
      </div>

      {/* Upcoming events list */}
      {events.length > 0 && (
        <div className="mt-8">
          <h3 className="text-small font-semibold text-muted-foreground uppercase tracking-wide mb-3">
            События месяца
          </h3>
          <div className="space-y-2">
            {events.map((ev) => {
              const cfg = EVENT_LABELS[ev.type] ?? EVENT_LABELS.OTHER
              const date = new Date(ev.startAt)
              return (
                <div key={ev.id} className="flex items-start gap-3 p-3 bg-card border rounded-card">
                  <div className="w-9 h-9 rounded-full bg-primary/10 flex flex-col items-center justify-center shrink-0">
                    <span className="text-label font-bold text-primary leading-none">
                      {date.getDate()}
                    </span>
                    <span className="text-label text-muted-foreground leading-none">
                      {MONTH_NAMES[date.getMonth()].slice(0, 3)}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-medium text-small text-foreground">{ev.title}</span>
                      <span className={`text-label px-1.5 py-0.5 rounded-full ${cfg.color}`}>{cfg.label}</span>
                    </div>
                    <div className="flex items-center gap-1 text-label text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      <LocalTime iso={date.toISOString()} />
                      {ev.endAt && (
                        <> — <LocalTime iso={new Date(ev.endAt).toISOString()} /></>
                      )}
                    </div>
                    {ev.teacherNote && (
                      <p className="text-label text-muted-foreground mt-0.5 line-clamp-1">{ev.teacherNote}</p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {events.length === 0 && (
        <div className="mt-8 text-center py-12 bg-card border rounded-card">
          <Calendar className="w-10 h-10 mx-auto mb-3 text-muted-foreground opacity-40" />
          <p className="text-small text-muted-foreground">В этом месяце событий нет</p>
        </div>
      )}
    </div>
  )
}
