import { NextRequest, NextResponse } from "next/server"
import { timingSafeEqual } from "node:crypto"
import { db } from "@/server/db"
import { notifyUser, quote, siteUrl } from "@/server/services/notify"
import { eventStudent, isClassEvent, listGoogleEvents, syncBookingsToGoogle } from "@/lib/google-calendar"
import { waLink, waNumber } from "@/lib/whatsapp"
import { del } from "@vercel/blob"
import { sendProjectChatOutbox } from "@/server/services/project-chat"
import { packageAlerts } from "@/server/services/package-alerts"

// Called every 10 minutes (the pg_cron job «alef-lesson-reminders» in the database; every 5 until 20.12.2026,
// made less often to stay within Vercel's free CPU limit). Telegram reminders about lessons:
// • the evening before (from 19:00 Israel time) — to the student: «Завтра в 18:00 урок иврита»;
// • 10–20 minutes before (AHEAD_MIN) — to the student and the teacher;
// • the evening before — to the teacher: tomorrow's lessons, with WhatsApp buttons for students without Telegram.
// • paid lessons running low (1 left or none) — to the teacher and the student, once per package (package-alerts).
// Lessons are the site's calendar events and the classes in the teacher's Google Calendar.
// Each reminder is sent once (ReminderLog), so an extra call does no harm.

export const dynamic = "force-dynamic"
export const maxDuration = 60

const AHEAD_MIN = 20
const EVENING_HOUR = 19

// Only the pg_cron job, which sends the secret. Without CRON_SECRET nobody gets in:
// the user-agent can be set by anyone, so it is not a check.
function allowed(req: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim()
  if (!secret) return false
  const got = Buffer.from(req.headers.get("authorization") ?? "")
  const want = Buffer.from(`Bearer ${secret}`)
  return got.length === want.length && timingSafeEqual(got, want)
}

interface Lesson {
  source: "site" | "google"
  id: string
  start: Date
  studentId: string
  studentUserId: string
  studentName: string
  teacherUserId: string
  tz: string
}

/** A class in the teacher's Google Calendar with no student on the site (e.g. someone without a cabinet) */
interface OtherClass {
  teacherUserId: string
  tz: string
  title: string
  start: Date
}

const dayKey = (d: Date, tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d)
const hourIn = (d: Date, tz: string) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hourCycle: "h23" }).format(d))
const timeIn = (d: Date, tz: string) => new Intl.DateTimeFormat("ru-RU", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(d)
const zoneLabel = (tz: string) => (tz === "Asia/Jerusalem" ? "по Израилю" : `(${tz})`)

/** Claims a reminder: true only the first time for this key */
async function claim(key: string) {
  try {
    await db.reminderLog.create({ data: { key } })
    return true
  } catch {
    return false
  }
}

/** The lessons of the next ~36 hours: the site's, and the Google Calendar classes that belong to a student */
async function upcomingLessons(now: Date, until: Date): Promise<{ lessons: Lesson[]; others: OtherClass[] }> {
  const lessons: Lesson[] = []
  const others: OtherClass[] = []
  const teachers = await db.teacherProfile.findMany({
    where: { isDemo: false },
    select: {
      id: true, userId: true, timezone: true,
      students: {
        where: { isActive: true, user: { deletedAt: null } },
        orderBy: { createdAt: "asc" },
        select: { id: true, firstName: true, lastName: true, userId: true, user: { select: { email: true } } },
      },
    },
  })
  for (const t of teachers) {
    const tz = t.timezone || "Asia/Jerusalem"
    const site = await db.calendarEvent.findMany({
      where: {
        status: "SCHEDULED",
        type: { in: ["LESSON", "MAKEUP", "TRIAL"] },
        startAt: { gt: now, lte: until },
        student: { teacherId: t.id, isActive: true },
      },
      select: { id: true, startAt: true, googleEventId: true, student: { select: { id: true, firstName: true, lastName: true, userId: true } } },
    })
    for (const e of site) {
      lessons.push({
        source: "site", id: e.id, start: e.startAt, tz, teacherUserId: t.userId,
        studentId: e.student.id, studentUserId: e.student.userId, studentName: `${e.student.firstName} ${e.student.lastName}`.trim(),
      })
    }
    const onSite = new Set(site.map((e) => e.googleEventId).filter(Boolean))
    const students = t.students.map((s) => ({ ...s, email: s.user.email.toLowerCase() }))
    let google: Awaited<ReturnType<typeof listGoogleEvents>> = null
    try {
      google = await listGoogleEvents(t.userId, now, until)
    } catch (e) {
      console.error("[reminders] google", String(e).slice(0, 200))
    }
    for (const g of google ?? []) {
      if (onSite.has(g.id)) continue
      const start = new Date(g.start)
      if (!(start > now)) continue
      const s = eventStudent(g, students)
      if (!s) {
        if (isClassEvent(g)) others.push({ teacherUserId: t.userId, tz, title: g.title, start })
        continue
      }
      lessons.push({
        source: "google", id: g.id, start, tz, teacherUserId: t.userId,
        studentId: s.id, studentUserId: s.userId, studentName: `${s.firstName} ${s.lastName}`.trim(),
      })
    }
  }
  return { lessons, others }
}

/** Attachments not tied to a message or homework a day after upload: the message was never sent */
async function dropUnsentAttachments(now: Date) {
  const old = await db.attachment.findMany({
    where: { messageId: null, homeworkId: null, createdAt: { lt: new Date(now.getTime() - 86_400_000) } },
    select: { id: true, url: true },
    take: 100,
  })
  if (!old.length) return
  await del(old.map((a) => a.url))
  await db.attachment.deleteMany({ where: { id: { in: old.map((a) => a.id) } } })
}

/**
 * The teacher's evening list of tomorrow's lessons. A student without Telegram gets no reminder from the bot,
 * so next to them is a «WhatsApp» button: it opens the chat with the reminder already typed in.
 */
async function eveningDigest(teacherUserId: string, tz: string, lessons: Lesson[], others: OtherClass[]) {
  const ids = [...new Set(lessons.map((l) => l.studentId))]
  const students = await db.studentProfile.findMany({ where: { id: { in: ids } }, select: { id: true, firstName: true, phone: true, whatsapp: true, userId: true } })
  const links = await db.telegramLink.findMany({
    where: { userId: { in: students.map((st) => st.userId) }, chatId: { not: null }, notifyReminders: true },
    select: { userId: true },
  })
  const byId = new Map(students.map((st) => [st.id, st]))
  const withTelegram = new Set(links.map((l) => l.userId))

  const rows: Array<{ start: Date; line: string }> = []
  const buttons: Array<Array<{ text: string; url: string }>> = []
  for (const l of [...lessons].sort((a, b) => a.start.getTime() - b.start.getTime())) {
    const st = byId.get(l.studentId)
    const time = timeIn(l.start, tz)
    const name = quote(l.studentName, 60)
    if (st && withTelegram.has(st.userId)) {
      rows.push({ start: l.start, line: `• <b>${time}</b> — ${name} · напоминание уйдёт в Telegram само` })
      continue
    }
    const number = waNumber(st?.whatsapp) ?? waNumber(st?.phone)
    if (!number) {
      rows.push({ start: l.start, line: `• <b>${time}</b> — ${name} · нет Telegram и телефона в карточке` })
      continue
    }
    rows.push({ start: l.start, line: `• <b>${time}</b> — ${name} · напомнить в WhatsApp ⬇️` })
    const text = `${st?.firstName ? `Здравствуйте, ${st.firstName}!` : "Здравствуйте!"} Напоминаю: завтра в ${time} ${zoneLabel(tz)} у нас урок иврита. До встречи!`
    buttons.push([{ text: `💬 ${time} — ${l.studentName}`.slice(0, 60), url: waLink(number, text) }])
  }
  for (const o of others) rows.push({ start: o.start, line: `• <b>${timeIn(o.start, tz)}</b> — ${quote(o.title, 60)} · ученика нет на сайте` })
  rows.sort((a, b) => a.start.getTime() - b.start.getTime())

  const html = [
    `📅 <b>Завтра уроки</b> (${rows.length}):`,
    ...rows.map((r) => r.line),
    ...(buttons.length ? ["", "Нажмите кнопку — откроется WhatsApp с готовым напоминанием, останется нажать «Отправить»."] : []),
  ].join("\n")
  return { teacherUserId, html, buttons }
}

export async function GET(req: NextRequest) {
  if (!allowed(req)) return NextResponse.json({ error: "forbidden" }, { status: 401 })

  // ?dry=1: only tells what is coming, sends nothing (for checking)
  const dry = req.nextUrl.searchParams.get("dry") === "1"
  const now = new Date()
  const { lessons, others } = await upcomingLessons(now, new Date(now.getTime() + 36 * 3_600_000))
  let soon = 0
  let evening = 0

  // Tomorrow's lessons of each teacher, for her evening list
  const teachers = new Map<string, { tz: string; lessons: Lesson[]; others: OtherClass[] }>()
  const isTomorrow = (d: Date, tz: string) => dayKey(d, tz) === dayKey(new Date(now.getTime() + 24 * 3_600_000), tz)
  for (const l of lessons) if (isTomorrow(l.start, l.tz)) {
    const t = teachers.get(l.teacherUserId) ?? { tz: l.tz, lessons: [], others: [] }
    t.lessons.push(l)
    teachers.set(l.teacherUserId, t)
  }
  for (const o of others) if (isTomorrow(o.start, o.tz)) {
    const t = teachers.get(o.teacherUserId) ?? { tz: o.tz, lessons: [], others: [] }
    t.others.push(o)
    teachers.set(o.teacherUserId, t)
  }

  if (dry) {
    return NextResponse.json({
      ok: true, dry: true,
      lessons: lessons.map((l) => ({ source: l.source, start: l.start.toISOString(), inMinutes: Math.round((l.start.getTime() - now.getTime()) / 60_000) })),
      others: others.length,
      digests: await Promise.all([...teachers].map(([id, t]) => eveningDigest(id, t.tz, t.lessons, t.others))),
    })
  }

  // The evening list: once a day per teacher, from 19:00
  let digests = 0
  for (const [id, t] of teachers) {
    if (hourIn(now, t.tz) < EVENING_HOUR) continue
    if (!(await claim(`digest:${id}:${dayKey(new Date(now.getTime() + 24 * 3_600_000), t.tz)}`))) continue
    const d = await eveningDigest(id, t.tz, t.lessons, t.others)
    await notifyUser(id, "reminders", d.html, undefined, d.buttons.length ? d.buttons : [[{ text: "Календарь", url: siteUrl("/teacher/calendar") }]])
    digests++
  }

  for (const l of lessons) {
    const key = `${l.source}:${l.id}:${l.start.toISOString()}`
    const minutes = Math.round((l.start.getTime() - now.getTime()) / 60_000)

    // 10–20 minutes before: the student and the teacher
    if (minutes <= AHEAD_MIN && (await claim(`soon:${key}`))) {
      if (l.source === "site") await db.calendarEvent.update({ where: { id: l.id }, data: { reminderSentAt: now } }).catch(() => {})
      const m = Math.max(1, minutes)
      await notifyUser(l.teacherUserId, "reminders",
        `⏰ Через ${m} мин урок с <b>${quote(l.studentName, 80)}</b> (${timeIn(l.start, l.tz)} ${zoneLabel(l.tz)})`,
        { label: "Календарь", path: "/teacher/calendar" })
      await notifyUser(l.studentUserId, "reminders",
        `⏰ Через ${m} мин начнётся урок иврита`,
        { label: "Открыть сайт", path: "/student" })
      soon++
      continue
    }

    // The evening before: only the student, once it is 19:00 in the teacher's timezone
    const tomorrow = dayKey(new Date(now.getTime() + 24 * 3_600_000), l.tz)
    if (hourIn(now, l.tz) >= EVENING_HOUR && dayKey(l.start, l.tz) === tomorrow && (await claim(`eve:${key}`))) {
      await notifyUser(l.studentUserId, "reminders",
        `📅 Завтра в <b>${timeIn(l.start, l.tz)}</b> ${zoneLabel(l.tz)} урок иврита. До встречи!`,
        { label: "Открыть сайт", path: "/student" })
      evening++
    }
  }

  // Old marks are not needed: a lesson more than a few days ago is never reminded again
  if (now.getUTCMinutes() < 5) {
    await db.reminderLog.deleteMany({ where: { sentAt: { lt: new Date(now.getTime() - 14 * 86_400_000) } } })
    // Once an hour as well: files uploaded for a message or homework that was never sent
    await dropUnsentAttachments(now).catch((e) => console.error("[cron] attachments", String(e).slice(0, 200)))
  }

  // Students' bookings that did not reach the teacher's Google Calendar at the time
  const synced = await syncBookingsToGoogle(now).catch((e) => { console.error("[cron] calendar sync", String(e).slice(0, 200)); return null })

  // Notes about fixes for the project's feedback chat, queued from the developer's computer
  const notes = await sendProjectChatOutbox().catch((e) => { console.error("[cron] project chat", String(e).slice(0, 200)); return 0 })

  // Paid lessons running low (1 left or none): once an hour, from 9:00 to 21:00 Israel time
  let packages: number | null = null
  const israelHour = hourIn(now, "Asia/Jerusalem")
  if (israelHour >= 9 && israelHour < 21 && (await claim(`pkgcheck:${now.toISOString().slice(0, 13)}`))) {
    packages = await packageAlerts(now).catch((e) => { console.error("[cron] packages", String(e).slice(0, 200)); return null })
  }

  return NextResponse.json({ ok: true, lessons: lessons.length, soon, evening, digests, notes, synced, packages })
}
