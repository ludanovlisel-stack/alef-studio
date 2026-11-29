"use server"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { revalidatePath } from "next/cache"
import { z } from "zod"

// ── Teacher: create ─────────────────────────────────────────────────────────

const createSchema = z.object({
  studentId: z.string().min(1),
  title: z.string().min(1, "Введите название"),
  instructions: z.string().optional(),
  lessonId: z.string().optional(),
  dueDate: z.string().optional(), // ISO string from input[type=date]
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

  const { studentId, title, instructions, lessonId, dueDate } = parsed.data

  // Verify student belongs to this teacher
  const student = await db.studentProfile.findUnique({
    where: { id: studentId, teacherId: teacher.id },
  })
  if (!student) return { success: false as const, error: "Ученик не найден" }

  const hw = await db.homeworkAssignment.create({
    data: {
      studentId,
      title,
      instructions: instructions || null,
      lessonId: lessonId || null,
      dueDate: dueDate ? new Date(dueDate) : null,
      status: "NOT_STARTED",
    },
  })

  revalidatePath("/teacher/homework")
  return { success: true as const, data: { id: hw.id } }
}

// ── Teacher: get list ───────────────────────────────────────────────────────

export async function getTeacherHomeworks(filters?: { studentId?: string; status?: string }) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") return []

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) return []

  const students = await db.studentProfile.findMany({
    where: { teacherId: teacher.id, archivedAt: null },
    select: { id: true },
  })
  const studentIds = students.map((s) => s.id)

  return db.homeworkAssignment.findMany({
    where: {
      studentId: { in: studentIds },
      ...(filters?.studentId ? { studentId: filters.studentId } : {}),
      ...(filters?.status ? { status: filters.status as never } : {}),
    },
    include: {
      student: { include: { user: { select: { name: true, email: true } } } },
      lesson: { select: { titleRu: true } },
      submission: true,
    },
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
  })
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

  revalidatePath("/teacher/homework")
  revalidatePath(`/teacher/homework/${input.homeworkId}`)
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

  await db.homeworkAssignment.delete({ where: { id: homeworkId } })
  revalidatePath("/teacher/homework")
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

export async function submitHomework(homeworkId: string, text: string) {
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

  if (hw.submission) {
    // Update existing submission
    await db.homeworkSubmission.update({
      where: { homeworkId },
      data: { answers: { text } },
    })
  } else {
    await db.homeworkSubmission.create({
      data: {
        homeworkId,
        answers: { text },
        submittedAt: new Date(),
      },
    })
  }

  await db.homeworkAssignment.update({
    where: { id: homeworkId },
    data: { status: "SUBMITTED", submittedAt: new Date() },
  })

  revalidatePath("/student/homework")
  revalidatePath(`/student/homework/${homeworkId}`)
  return { success: true as const }
}
