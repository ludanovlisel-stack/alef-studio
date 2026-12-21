"use server"

import { checkAnswer } from "@/lib/exercise-check"
import type { ExerciseType } from "@/types/exercise"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { after } from "next/server"
import { notifyUser, quote, teacherUserIdOf } from "@/server/services/notify"
import { linkAttachments } from "@/server/services/attachments"
import { deleteBlobFiles } from "@/server/services/student-erase"
import { homeworkDraft, lessonsForHomework } from "@/server/services/homework-gen"
import { homeworkExercises, type HomeworkAnswers, type HomeworkExerciseResult } from "@/lib/homework-exercises"
import { spendAi } from "@/server/services/ai-quota"

// ── Teacher: create ─────────────────────────────────────────────────────────

const createSchema = z.object({
  studentId: z.string().min(1),
  title: z.string().min(1, "Введите название"),
  instructions: z.string().optional(),
  lessonId: z.string().optional(),
  dueDate: z.string().optional(), // ISO string from input[type=date]
  // Auto-checked exercises from the AI draft, as the teacher left them
  exercises: z.array(z.object({
    key: z.string(), type: z.string(), titleRu: z.string(), instructions: z.string(),
    content: z.unknown(), correctAnswer: z.unknown(), explanation: z.string().nullable(),
  })).max(30).optional(),
})

export async function createHomework(input: z.infer<typeof createSchema>) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false as const, error: "Нет доступа" }
  }

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) return { success: false as const, error: "Профиль учителя не найден" }

  const parsed = createSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false as const, error: parsed.error.issues[0]?.message ?? "Ошибка" }
  }

  const { studentId, title, instructions, lessonId, dueDate, exercises } = parsed.data

  // Verify student belongs to this teacher
  const student = await db.studentProfile.findUnique({
    where: { id: studentId, teacherId: teacher.id },
  })
  if (!student) return { success: false as const, error: "Ученик не найден" }
  // The linked lesson must be the teacher's own or one of this student's lessons
  if (lessonId && !(await db.lesson.findFirst({
    where: {
      id: lessonId, deletedAt: null,
      OR: [
        { authorId: session.user.id },
        { assignments: { some: { studentId } } },
        { coursePositions: { some: { course: { enrollments: { some: { studentId } } } } } },
      ],
    },
    select: { id: true },
  })))
    return { success: false as const, error: "Урок не найден" }

  const hw = await db.homeworkAssignment.create({
    data: {
      studentId,
      title,
      instructions: instructions || null,
      lessonId: lessonId || null,
      dueDate: dueDate ? new Date(dueDate) : null,
      status: "NOT_STARTED",
      ...(exercises?.length ? { exercises: exercises as object[], isAiGenerated: true } : {}),
    },
  })

  after(async () => {
    const who = await teacherUserIdOf(studentId)
    if (who) await notifyUser(who.studentUserId, "homework", `📚 <b>Новое домашнее задание</b>\n${quote(title, 200)}${dueDate ? `\nСрок: ${new Date(dueDate).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}` : ""}`, { label: "Открыть задание", path: `/student/homework/${hw.id}` })
  })

  revalidatePath("/teacher/homework")
  return { success: true as const, data: { id: hw.id } }
}

// ── Teacher: AI draft from the lessons a student has done ───────────────────

async function teacherStudent(studentId: string) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") return null
  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) return null
  return db.studentProfile.findFirst({ where: { id: studentId, teacherId: teacher.id }, select: { id: true, currentLevel: true } })
}

export async function getStudentLessonsForHomework(studentId: string) {
  const student = await teacherStudent(studentId)
  if (!student) return null
  return { level: student.currentLevel, lessons: await lessonsForHomework(student.id) }
}

export async function generateHomeworkDraft(studentId: string, lessonIds: string[]) {
  const student = await teacherStudent(studentId)
  if (!student) return { success: false as const, error: "Нет доступа" }
  const allowed = new Set((await lessonsForHomework(student.id)).map((l) => l.id))
  const ids = lessonIds.filter((id) => allowed.has(id)).slice(0, 5)
  if (!ids.length) return { success: false as const, error: "Выберите хотя бы один урок ученика" }
  { const over = await spendAi(); if (over) return { success: false as const, error: over } }
  try {
    const draft = await homeworkDraft({ level: student.currentLevel, lessonIds: ids, count: 8 })
    if (!draft.exercises.length) return { success: false as const, error: "ИИ не смог составить упражнения — попробуйте ещё раз" }
    return { success: true as const, data: draft }
  } catch (e) {
    console.error("[homework] draft", e)
    return { success: false as const, error: "Не получилось составить задание — попробуйте ещё раз" }
  }
}

// ── Teacher: add feedback ───────────────────────────────────────────────────

const feedbackSchema = z.object({
  homeworkId: z.string(),
  feedback: z.string().optional(),
  score: z.number().int().min(0).max(100).optional(),
})

export async function reviewHomework(input: z.infer<typeof feedbackSchema>) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false as const, error: "Нет доступа" }
  }

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) return { success: false as const, error: "Профиль учителя не найден" }

  // Verify teacher owns this homework
  const hw = await db.homeworkAssignment.findFirst({
    where: {
      id: input.homeworkId,
      student: { teacherId: teacher.id },
    },
  })
  if (!hw) return { success: false as const, error: "Задание не найдено" }

  await db.homeworkAssignment.update({
    where: { id: input.homeworkId },
    data: {
      feedback: input.feedback || null,
      score: input.score ?? null,
      status: "REVIEWED",
      reviewedAt: new Date(),
    },
  })

  after(async () => {
    const who = await teacherUserIdOf(hw.studentId)
    if (who) await notifyUser(who.studentUserId, "homework", `✅ <b>Преподаватель проверил задание</b>\n${quote(hw.title, 200)}${input.score != null ? `\nОценка: ${input.score}/100` : ""}${input.feedback ? `\n\n${quote(input.feedback)}` : ""}`, { label: "Посмотреть", path: `/student/homework/${hw.id}` })
  })

  revalidatePath("/teacher/homework")
  revalidatePath(`/teacher/homework/${input.homeworkId}`)
  return { success: true as const }
}

// ── Teacher: edit ───────────────────────────────────────────────────────────

const editSchema = z.object({
  homeworkId: z.string().min(1),
  title: z.string().trim().min(1, "Введите название").max(200),
  instructions: z.string().max(10000).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
})

/** The teacher corrects a homework she gave (title, task text, due date); the student is told it changed */
export async function updateHomework(input: z.infer<typeof editSchema>) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") return { success: false as const, error: "Нет доступа" }
  const parsed = editSchema.safeParse(input)
  if (!parsed.success) return { success: false as const, error: parsed.error.issues[0]?.message ?? "Ошибка" }
  const { homeworkId, title, instructions, dueDate } = parsed.data

  const hw = await db.homeworkAssignment.findFirst({
    where: { id: homeworkId, student: { teacher: { userId: session.user.id } } },
    select: { id: true, studentId: true },
  })
  if (!hw) return { success: false as const, error: "Не найдено" }

  await db.homeworkAssignment.update({
    where: { id: hw.id },
    data: { title, instructions: instructions?.trim() || null, dueDate: dueDate ? new Date(dueDate) : null },
  })

  after(async () => {
    const who = await teacherUserIdOf(hw.studentId)
    if (who) await notifyUser(who.studentUserId, "homework", `✏️ <b>Домашнее задание изменено</b>\n${quote(title, 200)}${dueDate ? `\nСрок: ${new Date(dueDate).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}` : ""}`, { label: "Открыть задание", path: `/student/homework/${hw.id}` })
  })

  revalidatePath("/teacher/homework")
  revalidatePath(`/teacher/homework/${hw.id}`)
  revalidatePath("/student", "layout")
  return { success: true as const }
}

// ── Teacher: delete ─────────────────────────────────────────────────────────

export async function deleteHomework(homeworkId: string) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false as const, error: "Нет доступа" }
  }

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) return { success: false as const, error: "Профиль учителя не найден" }

  const hw = await db.homeworkAssignment.findFirst({
    where: { id: homeworkId, student: { teacherId: teacher.id } },
  })
  if (!hw) return { success: false as const, error: "Не найдено" }

  // The student's answer and attached files go with it; an answer already sent no longer blocks the deletion
  const files = await db.attachment.findMany({ where: { homeworkId }, select: { url: true } })
  await db.$transaction([
    db.attachment.deleteMany({ where: { homeworkId } }),
    db.homeworkSubmission.deleteMany({ where: { homeworkId } }),
    db.homeworkAssignment.delete({ where: { id: homeworkId } }),
  ])
  await deleteBlobFiles(files.map((f) => f.url))
  revalidatePath("/teacher/homework")
  revalidatePath("/student", "layout")
  return { success: true as const }
}

// ── Student: get list ───────────────────────────────────────────────────────

export async function getStudentHomeworks() {
  const session = await auth()
  if (!session?.user || session.user.role !== "STUDENT") return []

  const student = await db.studentProfile.findUnique({ where: { userId: session.user.id } })
  if (!student) return []

  return db.homeworkAssignment.findMany({
    where: { studentId: student.id },
    include: {
      lesson: { select: { titleRu: true, id: true } },
      submission: true,
    },
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
  })
}

// ── Student: submit ─────────────────────────────────────────────────────────

export async function submitHomework(homeworkId: string, text: string, results?: HomeworkExerciseResult[], attachmentIds?: string[]) {
  const session = await auth()
  if (!session?.user || session.user.role !== "STUDENT") {
    return { success: false as const, error: "Нет доступа" }
  }

  const student = await db.studentProfile.findUnique({ where: { userId: session.user.id } })
  if (!student) return { success: false as const, error: "Профиль не найден" }

  const hw = await db.homeworkAssignment.findFirst({
    where: { id: homeworkId, studentId: student.id },
    include: { submission: true },
  })
  if (!hw) return { success: false as const, error: "Задание не найдено" }

  // Exercise results only for this homework's own exercises
  // A text-only change keeps the exercise results sent before
  const byKey = new Map(homeworkExercises(hw.exercises).map((e) => [e.key, e]))
  const keys = new Set(byKey.keys())
  const before = (hw.submission?.answers as HomeworkAnswers | null)?.results ?? []
  // Right or wrong is decided here again from the homework's own answer key, not taken from the page
  const fresh = (results ?? []).filter((r) => r && keys.has(r.key)).map((r) => {
    const ex = byKey.get(r.key)!
    const answer = r.answer ?? null
    const res = checkAnswer(ex.type as ExerciseType, ex.content as never, ex.correctAnswer as never, answer)
    return { key: r.key, isCorrect: res.isCorrect, ...(res.pending ? { pending: true } : {}), answer }
  })
  const checked = results ? fresh : before.filter((r) => keys.has(r.key))
  const answers = JSON.parse(JSON.stringify(checked.length
    ? { text, results: checked, correct: checked.filter((r) => r.isCorrect).length, total: keys.size }
    : { text }))

  if (hw.submission) {
    // Update existing submission
    await db.homeworkSubmission.update({
      where: { homeworkId },
      data: { answers },
    })
  } else {
    await db.homeworkSubmission.create({
      data: {
        homeworkId,
        answers,
        submittedAt: new Date(),
      },
    })
  }

  await db.homeworkAssignment.update({
    where: { id: homeworkId },
    data: { status: "SUBMITTED", submittedAt: new Date() },
  })
  // Photos of the notebook, files, voice recordings sent with the answer
  const attached = await linkAttachments(attachmentIds, { userId: session.user.id, studentId: student.id }, { homeworkId })

  after(async () => {
    const who = await teacherUserIdOf(student.id)
    const score = typeof answers.correct === "number" ? `\nУпражнения: ${answers.correct} из ${answers.total} верно` : ""
    const files = attached.length ? `\nВложения: ${attached.length}` : ""
    if (who) await notifyUser(who.teacherUserId, "homework", `📝 <b>${quote(who.studentName, 80)}</b> сдал(а) домашнее задание\n${quote(hw.title, 200)}${score}${files}`, { label: "Проверить", path: `/teacher/homework/${hw.id}` })
  })

  revalidatePath("/student/homework")
  revalidatePath(`/student/homework/${homeworkId}`)
  return { success: true as const }
}
