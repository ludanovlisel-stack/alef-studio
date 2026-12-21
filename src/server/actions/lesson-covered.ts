"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { studentLessonAccess } from "@/server/services/lesson-access"
import { markCovered } from "@/server/services/lesson-covered"

// «Прошли на уроке»: lessons the teacher went through with the student in class, out of order, open at once
// for the student to repeat (see lesson-access)

type Result = { success: true } | { success: false; error: string }

async function ownStudent(studentId: string) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") return null
  const student = await db.studentProfile.findFirst({
    where: { id: studentId, teacher: { userId: session.user.id } },
    select: { id: true },
  })
  return student ? { userId: session.user.id, studentId: student.id } : null
}

const markSchema = z.object({
  studentId: z.string().min(1),
  lessonIds: z.array(z.string().min(1)).min(1).max(30),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
})

export async function markLessonsCovered(input: z.infer<typeof markSchema>): Promise<Result> {
  const parsed = markSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: "Выберите уроки и день занятия" }
  const { studentId, date } = parsed.data
  const own = await ownStudent(studentId)
  if (!own) return { success: false, error: "Нет доступа" }

  // Noon in Israel on that day, so the day is the same wherever it is read
  const coveredAt = new Date(`${date}T12:00:00+02:00`)
  const now = Date.now()
  if (Number.isNaN(coveredAt.getTime()) || coveredAt.getTime() > now + 36 * 3_600_000 || coveredAt.getTime() < now - 366 * 86_400_000) {
    return { success: false, error: "Проверьте день занятия" }
  }

  // The student's own programme, or the teacher's own published lessons
  const ids = [...new Set(parsed.data.lessonIds)]
  const access = await studentLessonAccess(studentId)
  const inProgramme = new Set(access.order)
  const lessons = await db.lesson.findMany({
    where: { id: { in: ids }, status: "PUBLISHED", deletedAt: null },
    select: { id: true, authorId: true },
  })
  const allowed = lessons.filter((l) => inProgramme.has(l.id) || l.authorId === own.userId).map((l) => l.id)
  if (allowed.length !== ids.length) return { success: false, error: "Некоторые уроки недоступны" }

  await markCovered(studentId, allowed, coveredAt)

  revalidatePath(`/teacher/students/${studentId}`)
  revalidatePath("/student", "layout")
  return { success: true }
}

export async function unmarkLessonCovered(studentId: string, lessonId: string): Promise<Result> {
  const own = await ownStudent(studentId)
  if (!own) return { success: false, error: "Нет доступа" }
  await db.lessonAssignment.updateMany({ where: { studentId, lessonId, coveredAt: { not: null } }, data: { coveredAt: null } })
  revalidatePath(`/teacher/students/${studentId}`)
  revalidatePath("/student", "layout")
  return { success: true }
}
