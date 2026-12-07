"use server"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { revalidatePath } from "next/cache"
import { after } from "next/server"
import { z } from "zod"
import { FEEDBACK_COMMENT_MAX, FEEDBACK_DAYS } from "@/lib/lesson-ticket"
import { notifyUser, quote } from "@/server/services/notify"

const ilDay = new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Jerusalem", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })

const schema = z.object({
  eventId: z.string().min(1).max(64),
  stars: z.number().int().min(1, "Поставьте от 1 до 5 звёзд").max(5, "Поставьте от 1 до 5 звёзд"),
  comment: z.string().trim().max(FEEDBACK_COMMENT_MAX, `Не больше ${FEEDBACK_COMMENT_MAX} символов`).optional(),
})

/**
 * The student rates a lesson that already took place: 1–5 stars and an optional comment.
 * Only their own lesson, only once, only within FEEDBACK_DAYS after it ended. Only the teacher sees it.
 */
export async function submitLessonFeedback(input: { eventId: string; stars: number; comment?: string }) {
  const session = await auth()
  if (session?.user?.role !== "STUDENT") return { success: false as const, error: "Нет доступа" }
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { success: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте оценку" }
  const { eventId, stars } = parsed.data
  const comment = parsed.data.comment || null

  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true, firstName: true, lastName: true, teacher: { select: { userId: true } } },
  })
  if (!student) return { success: false as const, error: "Нет доступа" }

  const now = new Date()
  const event = await db.calendarEvent.findFirst({
    where: {
      id: eventId,
      studentId: student.id,
      status: { not: "CANCELLED" },
      endAt: { lte: now, gte: new Date(now.getTime() - FEEDBACK_DAYS * 86_400_000) },
    },
    select: { id: true, startAt: true, feedback: { select: { id: true } } },
  })
  if (!event) return { success: false as const, error: "Этот урок нельзя оценить" }
  if (event.feedback) return { success: false as const, error: "Вы уже оценили этот урок" }

  try {
    await db.lessonFeedback.create({ data: { eventId: event.id, studentId: student.id, stars, comment } })
  } catch {
    // A second click in another tab: the unique eventId keeps one rating per lesson
    return { success: false as const, error: "Вы уже оценили этот урок" }
  }

  const name = `${student.firstName} ${student.lastName}`.trim()
  after(() => notifyUser(student.teacher.userId, "messages",
    [
      `${"★".repeat(stars)}${"☆".repeat(5 - stars)} <b>${quote(name, 80)}</b> оценил(а) урок`,
      ilDay.format(event.startAt),
      comment ? `«${quote(comment, FEEDBACK_COMMENT_MAX)}»` : null,
    ].filter(Boolean).join("\n"),
    { label: "Карточка ученика", path: `/teacher/students/${student.id}` }))

  revalidatePath("/student")
  revalidatePath(`/teacher/students/${student.id}`)
  return { success: true as const }
}
