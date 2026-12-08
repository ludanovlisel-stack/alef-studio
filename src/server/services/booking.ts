import { db } from "@/server/db"
import { googleBusy } from "@/lib/google-calendar"

// Lesson booking: the teacher's weekly hours minus her Google Calendar busy times and lessons already booked.

export const BOOKING = {
  lessonMinutes: 60,
  stepMinutes: 60, // lessons start once an hour from the start of the working hours (13:00, 14:00, …)
  horizonDays: 21, // how far ahead students can book
  minNoticeHours: 12, // no booking for the next 12 hours
  cancelHours: 24, // a student may cancel up to 24 hours before
  maxUpcoming: 4, // future lessons one student may hold booked at a time
}

// ── Time zones without a library: the teacher's wall clock ↔ UTC ────────────────

function tzOffsetMinutes(at: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(at)
  const v = (t: string) => Number(parts.find((p) => p.type === t)?.value)
  const asUtc = Date.UTC(v("year"), v("month") - 1, v("day"), v("hour"), v("minute"))
  return Math.round((asUtc - Math.floor(at.getTime() / 60_000) * 60_000) / 60_000)
}

/** The instant when the clock in `timeZone` shows that date and minute of the day */
export function zonedInstant(y: number, m: number, d: number, minute: number, timeZone: string) {
  const guess = Date.UTC(y, m, d, 0, minute)
  let t = guess - tzOffsetMinutes(new Date(guess), timeZone) * 60_000
  t = guess - tzOffsetMinutes(new Date(t), timeZone) * 60_000 // second pass across a DST switch
  return new Date(t)
}

/** Calendar date (y, m, d, weekday) in `timeZone` */
export function zonedDate(at: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" }).formatToParts(at)
  const v = (t: string) => parts.find((p) => p.type === t)?.value ?? ""
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(v("weekday"))
  return { y: Number(v("year")), m: Number(v("month")) - 1, d: Number(v("day")), weekday }
}

const overlaps = (a: { start: Date; end: Date }, b: { start: Date; end: Date }) => a.start < b.end && b.start < a.end

export interface Slot { start: string; end: string; status: "free" | "busy" | "mine" }
export interface SlotDay { date: string; weekday: number; slots: Slot[] }

/**
 * Every possible lesson start within the teacher's hours for the next weeks, marked free or busy.
 * Busy slots carry no details: students only learn that the time is taken.
 */
export async function bookingSlots(teacherId: string, forStudentId?: string) {
  const teacher = await db.teacherProfile.findUnique({ where: { id: teacherId }, include: { availability: true } })
  if (!teacher) return { days: [] as SlotDay[], timeZone: "Asia/Jerusalem", calendarProblem: false }
  const tz = teacher.timezone || "Asia/Jerusalem"
  const now = new Date()
  const earliest = new Date(now.getTime() + BOOKING.minNoticeHours * 3_600_000)
  const until = new Date(now.getTime() + (BOOKING.horizonDays + 1) * 86_400_000)

  const booked = await db.calendarEvent.findMany({
    where: { student: { teacherId }, status: "SCHEDULED", startAt: { lt: until }, endAt: { gt: now } },
    select: { startAt: true, endAt: true, studentId: true },
  })
  let google: Array<{ start: Date; end: Date }> = []
  let calendarProblem = false
  try {
    google = await googleBusy(teacher.userId, now, until)
  } catch {
    // Without the calendar the site still knows its own lessons; the teacher sees the problem on her page
    calendarProblem = true
  }
  const ownLessons = booked.map((b) => ({ start: b.startAt, end: b.endAt, mine: b.studentId === forStudentId }))

  const days: SlotDay[] = []
  for (let i = 0; i <= BOOKING.horizonDays; i++) {
    const day = zonedDate(new Date(now.getTime() + i * 86_400_000), tz)
    const windows = teacher.availability.filter((w) => w.weekday === day.weekday).sort((a, b) => a.startMinute - b.startMinute)
    const slots: Slot[] = []
    for (const w of windows) {
      for (let m = w.startMinute; m + BOOKING.lessonMinutes <= w.endMinute; m += BOOKING.stepMinutes) {
        const start = zonedInstant(day.y, day.m, day.d, m, tz)
        const end = new Date(start.getTime() + BOOKING.lessonMinutes * 60_000)
        if (start < earliest) continue
        const slot = { start, end }
        const own = ownLessons.find((l) => overlaps(l, slot))
        const status = own?.mine && own.start.getTime() === start.getTime() ? "mine"
          : own || google.some((g) => overlaps(g, slot)) ? "busy" : "free"
        if (!slots.some((s) => s.start === start.toISOString())) slots.push({ start: start.toISOString(), end: end.toISOString(), status })
      }
    }
    if (slots.length) {
      const pad = (n: number) => String(n).padStart(2, "0")
      days.push({ date: `${day.y}-${pad(day.m + 1)}-${pad(day.d)}`, weekday: day.weekday, slots })
    }
  }
  return { days, timeZone: tz, calendarProblem }
}
