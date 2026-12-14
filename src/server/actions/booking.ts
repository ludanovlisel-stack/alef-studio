"use server"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { BOOKING, bookingSlots } from "@/server/services/booking"
import { calendarAuthUrl, createGoogleEvent, deleteGoogleEvent } from "@/lib/google-calendar"
import { after } from "next/server"
import { cookies } from "next/headers"
import { newOAuthState, oauthStateCookie } from "@/lib/oauth-state"
import { notifyUser, quote } from "@/server/services/notify"

const ilTime = new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Jerusalem", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })

async function currentTeacher() {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return null
  return db.teacherProfile.findUnique({ where: { userId: session.user.id } })
}

async function currentStudent() {
  const session = await auth()
  if (session?.user?.role !== "STUDENT") return null
  return db.studentProfile.findUnique({
    where: { userId: session.user.id },
    include: { teacher: { select: { id: true, userId: true } } },
  })
}

// ── Teacher: weekly hours and the Google Calendar ─────────────────────────────

export async function getBookingSetup() {
  const teacher = await currentTeacher()
  if (!teacher) return null
  const [windows, conn] = await Promise.all([
    db.teacherAvailability.findMany({ where: { teacherId: teacher.id }, orderBy: [{ weekday: "asc" }, { startMinute: "asc" }] }),
    db.googleCalendarConnection.findUnique({ where: { userId: teacher.userId }, select: { email: true, isActive: true, lastError: true } }),
  ])
  return {
    windows: windows.map((w) => ({ weekday: w.weekday, startMinute: w.startMinute, endMinute: w.endMinute })),
    google: conn ? { email: conn.email, isActive: conn.isActive, lastError: conn.lastError } : null,
    timeZone: teacher.timezone,
  }
}

const windowSchema = z.object({
  weekday: z.number().int().min(0).max(6),
  startMinute: z.number().int().min(0).max(24 * 60),
  endMinute: z.number().int().min(0).max(24 * 60),
})

export async function saveAvailability(windows: Array<z.infer<typeof windowSchema>>) {
  const teacher = await currentTeacher()
  if (!teacher) return { success: false as const, error: "Нет доступа" }
  const parsed = z.array(windowSchema).max(70).safeParse(windows)
  if (!parsed.success) return { success: false as const, error: "Неверное время" }
  const bad = parsed.data.find((w) => w.endMinute - w.startMinute < BOOKING.lessonMinutes)
  if (bad) return { success: false as const, error: "Промежуток должен быть не короче одного урока (60 минут)" }
  await db.$transaction(async (tx) => {
    await tx.teacherAvailability.deleteMany({ where: { teacherId: teacher.id } })
    if (parsed.data.length) await tx.teacherAvailability.createMany({ data: parsed.data.map((w) => ({ ...w, teacherId: teacher.id })) })
  })
  revalidatePath("/teacher/calendar")
  return { success: true as const }
}

export async function googleCalendarConnectUrl() {
  const teacher = await currentTeacher()
  if (!teacher) return null
  const state = newOAuthState("calendar")
  ;(await cookies()).set(oauthStateCookie(state))
  return calendarAuthUrl(state)
}

export async function disconnectGoogleCalendar() {
  const teacher = await currentTeacher()
  if (!teacher) return { success: false as const, error: "Нет доступа" }
  await db.googleCalendarConnection.deleteMany({ where: { userId: teacher.userId } })
  revalidatePath("/teacher/calendar")
  return { success: true as const }
}

/** What students see, for the teacher's own check */
export async function previewTeacherSlots() {
  const teacher = await currentTeacher()
  if (!teacher) return null
  return bookingSlots(teacher.id)
}

// ── Student: see free time, book, cancel ──────────────────────────────────────

export async function getStudentBookingSlots() {
  const student = await currentStudent()
  if (!student) return null
  const { days, timeZone } = await bookingSlots(student.teacher.id, student.id)
  return { days, timeZone, cancelHours: BOOKING.cancelHours }
}

export async function bookLesson(startIso: string) {
  const student = await currentStudent()
  if (!student) return { success: false as const, error: "Нет доступа" }
  const start = new Date(startIso)
  if (Number.isNaN(start.getTime())) return { success: false as const, error: "Неверное время" }

  // The slot is checked again on the server: the page may be minutes old
  const { days } = await bookingSlots(student.teacher.id, student.id)
  const slot = days.flatMap((d) => d.slots).find((s) => s.start === start.toISOString())
  if (!slot || slot.status !== "free") return { success: false as const, error: "Это время уже занято — выберите другое" }
  const end = new Date(slot.end)

  const event = await db.$transaction(async (tx) => {
    // One student does not take the whole calendar: at most BOOKING.maxUpcoming future lessons at a time.
    // The lock makes two bookings sent at once by the same student count each other.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"booking:" + student.id}))`
    const upcoming = await tx.calendarEvent.count({ where: { studentId: student.id, status: "SCHEDULED", endAt: { gt: new Date() } } })
    if (upcoming >= BOOKING.maxUpcoming) return "limit" as const
    const clash = await tx.calendarEvent.findFirst({
      where: { student: { teacherId: student.teacher.id }, status: "SCHEDULED", startAt: { lt: end }, endAt: { gt: start } },
    })
    if (clash) return null
    return tx.calendarEvent.create({
      data: { studentId: student.id, title: "Урок иврита", type: "LESSON", status: "SCHEDULED", startAt: start, endAt: end, studentNote: "Записался(-ась) через сайт" },
    })
  })
  if (event === "limit") {
    return { success: false as const, error: `Можно держать записанными не больше ${BOOKING.maxUpcoming} уроков вперёд. Следующий урок можно выбрать после ближайшего или напишите преподавателю` }
  }
  if (!event) return { success: false as const, error: "Это время только что заняли — выберите другое" }

  // Into the teacher's Google Calendar; the booking stands even if Google is unavailable,
  // and the cron adds it there later (syncBookingsToGoogle)
  let inGoogle = false
  try {
    const googleEventId = await createGoogleEvent(student.teacher.userId, {
      title: `Урок: ${student.firstName} ${student.lastName}`.trim(),
      description: "Ученик записался через сайт «Алеф»",
      start, end,
    })
    if (googleEventId) {
      await db.calendarEvent.update({ where: { id: event.id }, data: { googleEventId } })
      inGoogle = true
    }
  } catch (e) {
    console.error("[booking] google event", e)
  }

  after(() => notifyUser(student.teacher.userId, "bookings",
    `📅 <b>${quote(`${student.firstName} ${student.lastName}`.trim(), 80)}</b> записался(-ась) на урок\n${ilTime.format(start)}` +
      (inGoogle ? "" : "\n⚠️ В Google Календарь урок пока не попал: сайт добавит его сам, как только календарь будет доступен"),
    { label: "Календарь", path: "/teacher/calendar" }))

  revalidatePath("/student/calendar")
  revalidatePath("/teacher/calendar")
  return { success: true as const }
}

export async function cancelBookedLesson(eventId: string) {
  const student = await currentStudent()
  if (!student) return { success: false as const, error: "Нет доступа" }
  const event = await db.calendarEvent.findFirst({ where: { id: eventId, studentId: student.id, status: "SCHEDULED" } })
  if (!event) return { success: false as const, error: "Урок не найден" }
  if (event.startAt.getTime() - Date.now() < BOOKING.cancelHours * 3_600_000) {
    return { success: false as const, error: `Отменить можно не позже чем за ${BOOKING.cancelHours} часа до урока — напишите преподавателю` }
  }
  await db.calendarEvent.update({ where: { id: event.id }, data: { status: "CANCELLED", studentNote: "Отменён учеником" } })
  if (event.googleEventId) {
    try { await deleteGoogleEvent(student.teacher.userId, event.googleEventId) } catch (e) { console.error("[booking] google delete", e) }
  }
  after(() => notifyUser(student.teacher.userId, "bookings",
    `❌ <b>${quote(`${student.firstName} ${student.lastName}`.trim(), 80)}</b> отменил(а) урок\n${ilTime.format(event.startAt)}`,
    { label: "Календарь", path: "/teacher/calendar" }))
  revalidatePath("/student/calendar")
  revalidatePath("/teacher/calendar")
  return { success: true as const }
}

export async function getMyUpcomingLessons() {
  const student = await currentStudent()
  if (!student) return []
  const lessons = await db.calendarEvent.findMany({
    where: { studentId: student.id, status: "SCHEDULED", endAt: { gt: new Date() } },
    orderBy: { startAt: "asc" },
    take: 20,
    select: { id: true, title: true, startAt: true, endAt: true },
  })
  return lessons.map((l) => ({
    id: l.id, title: l.title, start: l.startAt.toISOString(), end: l.endAt.toISOString(),
    canCancel: l.startAt.getTime() - Date.now() >= BOOKING.cancelHours * 3_600_000,
  }))
}
