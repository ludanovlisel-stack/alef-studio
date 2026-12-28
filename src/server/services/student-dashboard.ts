import { db } from "@/server/db"
import { closedLabel } from "@/server/services/lesson-access"
import { loadStudentProgram } from "@/server/services/student-program"
import type { StudentHomeData } from "@/components/dashboard/StudentHome"
import { getBotToken } from "@/lib/telegram"
import { BOOKING } from "@/server/services/booking"
import { FEEDBACK_DAYS } from "@/lib/lesson-ticket"
import { cabinetOf } from "@/lib/student-cabinet"
import { schoolSummary } from "@/server/services/school-lessons"

const dateFmt = (d: Date) => d.toLocaleDateString("ru-RU", { day: "numeric", month: "short" })

/** Levels in order; YAEL is an exam, not a level, so it is not on the route */
const LEVELS = ["ZERO", "ALEF", "ALEF_PLUS", "BET", "GIMEL", "DALET", "HE"] as const

/**
 * Everything the student's home screen shows, read for one user. Returns where to send the student
 * instead, when the home screen is not theirs yet (no profile, a child's cabinet, no diagnostic).
 * Only reads; private teacher notes never leave the server.
 */
export async function loadStudentHome(userId: string): Promise<{ redirect: string } | { data: StudentHomeData }> {
  // Young children have their own cabinet with picture lessons and no diagnostic test. A light look first: the full
  // query below is the adult cabinet's, and a child waited for it before being sent on (audit 12.12.2026)
  const kind = await db.studentProfile.findUnique({ where: { userId }, select: { isKid: true, kidAge: true } })
  if (!kind) return { redirect: "/login" }
  if (kind.isKid) return { redirect: kind.kidAge === "teen" ? "/student/missions" : "/student/kids" }

  const now = new Date()
  const student = await db.studentProfile.findUnique({
    where: { userId },
    include: {
      homeworks: {
        where: { status: { in: ["NOT_STARTED", "IN_PROGRESS", "NEEDS_REVISION", "OVERDUE"] } },
        orderBy: { dueDate: "asc" },
        take: 8,
      },
      calendarEvents: {
        // A lesson that is on right now still counts: the card keeps the «Перейти на урок» button until the end
        where: { status: "SCHEDULED", endAt: { gte: now } },
        orderBy: { startAt: "asc" },
        take: 1,
      },
      flashcardProgress: {
        where: { dueDate: { lte: now } },
        select: { id: true },
        take: 200,
      },
      enrollments: {
        where: { isActive: true, course: { deletedAt: null } },
        orderBy: { enrolledAt: "desc" },
        take: 1,
        select: { course: { select: { titleRu: true, slug: true } } },
      },
    },
  })

  if (!student) return { redirect: "/login" }

  const completedDiag = await db.diagnosticSession.findFirst({
    where: { studentId: student.id, status: "COMPLETED" },
    select: { id: true },
  })
  // The test is for adults: a schoolchild of 12+ starts with the lessons the teacher gives
  if (!completedDiag && cabinetOf(student) !== "school") return { redirect: "/student/diagnostic" }

  const [teacher, reviewed, notes, cardsTotal, homeworkDone, toRate, school] = await Promise.all([
    db.teacherProfile.findUnique({
      where: { id: student.teacherId },
      select: { phone: true, telegram: true, whatsapp: true, meetLink: true, user: { select: { name: true } } },
    }),
    db.homeworkAssignment.findMany({
      where: { studentId: student.id, status: "REVIEWED", feedback: { not: null } },
      orderBy: { reviewedAt: "desc" },
      take: 5,
      select: { id: true, title: true, feedback: true, score: true, reviewedAt: true, updatedAt: true },
    }),
    // Only notes the student may see: shared by the teacher or written by the student
    db.note.findMany({
      where: {
        deletedAt: null,
        OR: [{ studentId: student.id, isShared: true }, { authorId: userId }],
      },
      orderBy: { updatedAt: "desc" },
      take: 6,
      select: { id: true, content: true, authorId: true, updatedAt: true },
    }),
    db.flashcardProgress.count({ where: { studentId: student.id } }),
    db.homeworkAssignment.count({ where: { studentId: student.id, status: { in: ["SUBMITTED", "REVIEWED"] } } }),
    // The latest lesson that took place in the last week and is not rated yet
    db.calendarEvent.findFirst({
      where: {
        studentId: student.id,
        status: { not: "CANCELLED" },
        type: { in: ["LESSON", "MAKEUP", "TRIAL"] },
        endAt: { lte: now, gte: new Date(now.getTime() - FEEDBACK_DAYS * 86_400_000) },
        feedback: { is: null },
      },
      orderBy: { endAt: "desc" },
      select: { id: true, title: true, startAt: true },
    }),
    schoolSummary(student),
  ])

  // The programme (course lessons and assigned ones, in order) and its progress: passed lessons out of all of them.
  // Lessons open on the days of the classes: the current one is the first open lesson not yet passed;
  // when every open lesson is passed it is the last open one, offered to study again.
  const program = await loadStudentProgram(student.id)
  const { access } = program
  const details = await db.lesson.findMany({
    where: { id: { in: program.items.map((i) => i.lessonId) } },
    select: {
      id: true, titleRu: true, descriptionRu: true, durationMinutes: true,
      _count: { select: { exercises: { where: { isActive: true } }, flashcards: { where: { isActive: true } } } },
    },
  })
  const lessonById = new Map(details.map((l) => [l.id, l]))
  const lessons = program.items.flatMap((i) => {
    const lesson = lessonById.get(i.lessonId)
    return lesson ? [{ ...i, lesson }] : []
  })
  const isOpen = (a: (typeof lessons)[number]) => a.open
  const inProgress = lessons.findIndex((a) => isOpen(a) && a.status === "IN_PROGRESS")
  const pending = lessons.findIndex((a) => isOpen(a) && a.status !== "COMPLETED")
  const lastOpen = lessons.findLastIndex(isOpen)
  const currentIdx = Math.max(0, inProgress >= 0 ? inProgress : pending >= 0 ? pending : lastOpen)
  const current = lessons[currentIdx]
  // Every open lesson is passed but the programme goes on: the next lesson is waiting for its class.
  // The card names it and says when it opens (the opening rules themselves are in lesson-access).
  const nextIdx = !program.allDone && inProgress < 0 && pending < 0 ? lessons.findIndex((a) => !isOpen(a)) : -1
  const nextLocked = nextIdx >= 0 ? lessons[nextIdx] : null
  // Lesson reminders come only through the Telegram bot: ask to connect it until it is
  const askTelegram = !!getBotToken() && !(await db.telegramLink.findUnique({ where: { userId }, select: { chatId: true } }))?.chatId
  const nextEvent = student.calendarEvents[0]
  const levelIdx = Math.max(0, LEVELS.indexOf(student.currentLevel as (typeof LEVELS)[number]))

  return {
    data: {
      firstName: student.firstName,
      diagnosticDone: !!completedDiag,
      school,
      level: student.currentLevel,
      levels: LEVELS.map((l, i) => ({ code: l, state: i < levelIdx ? "done" : i === levelIdx ? "current" : "ahead" })),
      goalsText: student.goals?.trim() || null,
      courseTitle: student.enrollments[0]?.course.titleRu ?? null,
      courseSlug: student.enrollments[0]?.course.slug ?? null,
      current: current
        ? {
            lessonId: current.lessonId,
            title: current.lesson.titleRu,
            description: current.lesson.descriptionRu,
            durationMinutes: current.lesson.durationMinutes,
            exercises: current.lesson._count.exercises,
            flashcards: current.lesson._count.flashcards,
            status: current.status ?? "PENDING",
            index: currentIdx + 1,
            total: lessons.length,
            prevId: lessons[currentIdx - 1]?.lessonId ?? null,
            nextId: lessons[currentIdx + 1] && isOpen(lessons[currentIdx + 1]) ? lessons[currentIdx + 1].lessonId : null,
          }
        : null,
      nextLocked: nextLocked
        ? {
            lessonId: nextLocked.lessonId,
            title: nextLocked.lesson.titleRu,
            durationMinutes: nextLocked.lesson.durationMinutes,
            index: nextIdx + 1,
            // The date is known only when the next class is in the calendar
            opensIso: access.nextOpening?.toISOString() ?? null,
          }
        : null,
      completedLessons: program.completed,
      totalLessons: program.total,
      programPercent: program.percent,
      programDone: program.allDone,
      nextEvent: nextEvent
        ? {
            id: nextEvent.id,
            iso: nextEvent.startAt.toISOString(),
            endIso: nextEvent.endAt.toISOString(),
            title: nextEvent.title,
            joinUrl: teacher?.meetLink ?? null,
            cancelHours: BOOKING.cancelHours,
          }
        : null,
      rateLesson: toRate ? { eventId: toRate.id, title: toRate.title, iso: toRate.startAt.toISOString() } : null,
      askTelegram,
      homeworkOpen: student.homeworks.length,
      homeworkNextDue: student.homeworks.find((h) => h.dueDate)?.dueDate?.toISOString() ?? null,
      homeworkDone,
      cardsTotal,
      cardsDue: student.flashcardProgress.length,
      upcoming: lessons.slice(Math.max(0, currentIdx - 1), currentIdx + 3).map((a) => ({
        lessonId: a.lessonId, title: a.lesson.titleRu, done: a.status === "COMPLETED", open: isOpen(a),
      })),
      feedback: reviewed.map((h) => ({
        id: h.id, title: h.title, feedback: h.feedback ?? "", score: h.score, date: dateFmt(h.reviewedAt ?? h.updatedAt),
      })),
      notes: notes.map((n) => ({
        id: n.id,
        text: n.content.length > 280 ? `${n.content.slice(0, 280)}…` : n.content,
        date: dateFmt(n.updatedAt),
        fromTeacher: n.authorId !== userId,
      })),
      teacher: teacher ? { name: teacher.user.name ?? "Преподаватель", phone: teacher.phone, telegram: teacher.telegram, whatsapp: teacher.whatsapp } : null,
      studentInitial: student.firstName.trim()[0]?.toUpperCase() ?? "Я",
      playlist: lessons.map((a) => ({
        assignmentId: a.assignmentId ?? `lesson:${a.lessonId}`,
        lessonId: a.lessonId,
        title: a.lesson.titleRu,
        durationMinutes: a.lesson.durationMinutes,
        status: a.status ?? "PENDING",
        lockNote: isOpen(a) ? null : closedLabel(access, a.lessonId),
      })),
      currentAssignmentId: current ? current.assignmentId ?? `lesson:${current.lessonId}` : null,
      homework: student.homeworks.map((h) => ({
        id: h.id,
        title: h.title,
        status: h.status,
        due: h.dueDate ? dateFmt(h.dueDate) : null,
        overdue: !!h.dueDate && h.dueDate < now,
      })),
    },
  }
}
