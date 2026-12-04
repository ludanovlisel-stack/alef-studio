import { NextRequest, NextResponse } from "next/server"
import { db } from "@/server/db"
import { notifyUser, quote } from "@/server/services/notify"

// Every few minutes: a Telegram reminder to the teacher and the student about 15 minutes before a lesson.
// Each lesson is reminded once (reminderSentAt), so an extra call does no harm.

export const dynamic = "force-dynamic"

const AHEAD_MIN = 20
const ilTime = new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Jerusalem", hour: "2-digit", minute: "2-digit" })

function allowed(req: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim()
  if (secret) return req.headers.get("authorization") === `Bearer ${secret}`
  return (req.headers.get("user-agent") ?? "").startsWith("vercel-cron")
}

export async function GET(req: NextRequest) {
  if (!allowed(req)) return NextResponse.json({ error: "forbidden" }, { status: 401 })

  const now = new Date()
  const due = await db.calendarEvent.findMany({
    where: {
      status: "SCHEDULED",
      type: { in: ["LESSON", "MAKEUP", "TRIAL"] },
      reminderSentAt: null,
      startAt: { gt: now, lte: new Date(now.getTime() + AHEAD_MIN * 60_000) },
    },
    select: {
      id: true, startAt: true,
      student: { select: { firstName: true, lastName: true, userId: true, teacher: { select: { userId: true } } } },
    },
    take: 50,
  })

  let sent = 0
  for (const ev of due) {
    // Claim the reminder first, so two runs at once never send it twice
    const claimed = await db.calendarEvent.updateMany({ where: { id: ev.id, reminderSentAt: null }, data: { reminderSentAt: now } })
    if (!claimed.count) continue
    const minutes = Math.max(1, Math.round((ev.startAt.getTime() - now.getTime()) / 60_000))
    const name = `${ev.student.firstName} ${ev.student.lastName}`.trim()
    await notifyUser(ev.student.teacher.userId, "reminders",
      `⏰ Через ${minutes} мин урок с <b>${quote(name, 80)}</b> (${ilTime.format(ev.startAt)} по Израилю)`,
      { label: "Календарь", path: "/teacher/calendar" })
    await notifyUser(ev.student.userId, "reminders",
      `⏰ Через ${minutes} мин начнётся урок иврита`,
      { label: "Открыть сайт", path: "/student/calendar" })
    sent++
  }
  return NextResponse.json({ ok: true, sent })
}
