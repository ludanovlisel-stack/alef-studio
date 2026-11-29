"use server"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { revalidatePath } from "next/cache"

export async function adjustStudentLevel(input: {
  diagSessionId: string
  studentId: string
  adjustedLevel: string
  note?: string
}) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false, error: "Нет доступа" }
  }

  // Verify this student belongs to this teacher
  const student = await db.studentProfile.findUnique({
    where: { id: input.studentId, teacherId: session.user.id },
  })
  if (!student) return { success: false, error: "Ученик не найден" }

  // Verify diagnostic session belongs to this student
  const diagSession = await db.diagnosticSession.findUnique({
    where: { id: input.diagSessionId, studentId: input.studentId },
  })
  if (!diagSession) return { success: false, error: "Сессия не найдена" }

  await db.$transaction([
    db.diagnosticSession.update({
      where: { id: input.diagSessionId },
      data: {
        adjustedLevel: input.adjustedLevel as never,
        adjustedBy: session.user.id,
        adjustedAt: new Date(),
        adjustmentNote: input.note ?? null,
      },
    }),
    db.studentProfile.update({
      where: { id: input.studentId },
      data: { currentLevel: input.adjustedLevel as never },
    }),
  ])

  revalidatePath(`/teacher/diagnostics/${input.studentId}`)
  revalidatePath("/teacher/diagnostics")
  return { success: true }
}
