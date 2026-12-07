"use server"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { revalidatePath } from "next/cache"
import { isLessonLink } from "@/lib/lesson-ticket"

// ─── Enrollments ──────────────────────────────────────────────────────────────

export async function enrollStudentInCourse(studentId: string, courseId: string) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false as const, error: "Нет доступа" }
  }

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) return { success: false as const, error: "Нет доступа" }

  // Verify student belongs to this teacher
  const student = await db.studentProfile.findFirst({
    where: { id: studentId, teacherId: teacher.id },
  })
  if (!student) return { success: false as const, error: "Ученик не найден" }

  try {
    await db.enrollment.upsert({
      where: { studentId_courseId: { studentId, courseId } },
      create: { studentId, courseId, isActive: true },
      update: { isActive: true, completedAt: null },
    })
    revalidatePath(`/teacher/students/${studentId}`)
    return { success: true as const }
  } catch {
    return { success: false as const, error: "Не удалось записать на курс" }
  }
}

export async function unenrollStudentFromCourse(studentId: string, courseId: string) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false as const, error: "Нет доступа" }
  }

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) return { success: false as const, error: "Нет доступа" }

  const student = await db.studentProfile.findFirst({
    where: { id: studentId, teacherId: teacher.id },
  })
  if (!student) return { success: false as const, error: "Ученик не найден" }

  try {
    await db.enrollment.updateMany({
      where: { studentId, courseId },
      data: { isActive: false },
    })
    revalidatePath(`/teacher/students/${studentId}`)
    return { success: true as const }
  } catch {
    return { success: false as const, error: "Не удалось отчислить с курса" }
  }
}

export async function updateTeacherProfile(teacherId: string, formData: FormData) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false as const, error: "Нет доступа" }
  }

  const phone = (formData.get("phone") as string | null)?.trim() || null
  const telegram = (formData.get("telegram") as string | null)?.trim() || null
  const whatsapp = (formData.get("whatsapp") as string | null)?.trim() || null
  const website = (formData.get("website") as string | null)?.trim() || null
  const meetLink = (formData.get("meetLink") as string | null)?.trim() || null
  // Students open it with one click, so only a real https address is accepted
  if (meetLink && !isLessonLink(meetLink)) {
    return { success: false as const, error: "Ссылка на урок должна начинаться с https://" }
  }
  const bio = (formData.get("bio") as string | null)?.trim() || null
  const timezone = (formData.get("timezone") as string | null) ?? "Asia/Jerusalem"
  const currency = (formData.get("currency") as string | null) ?? "ILS"

  try {
    await db.teacherProfile.update({
      where: { id: teacherId, userId: session.user.id },
      data: { phone, telegram, whatsapp, website, meetLink, bio, timezone, currency },
    })
    revalidatePath("/teacher/settings/profile")
    return { success: true as const }
  } catch {
    return { success: false as const, error: "Не удалось сохранить профиль" }
  }
}
