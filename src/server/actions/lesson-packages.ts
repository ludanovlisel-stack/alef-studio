"use server"

// The teacher's records of the lesson packages her students paid for (see services/lesson-packages).

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { auth } from "@/auth"
import { db } from "@/server/db"

async function teacherId() {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return null
  const t = await db.teacherProfile.findUnique({ where: { userId: session.user.id }, select: { id: true } })
  return t?.id ?? null
}

/** The package, if it belongs to one of this teacher's students */
async function ownPackage(tid: string, packageId: string) {
  return db.lessonPackage.findFirst({
    where: { id: packageId, deletedAt: null, student: { teacherId: tid } },
    select: { id: true, studentId: true },
  })
}

function refresh(studentId: string) {
  revalidatePath(`/teacher/students/${studentId}`)
  revalidatePath("/teacher/students")
  revalidatePath("/student")
}

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Укажите дату")

const addSchema = z.object({
  studentId: z.string().min(1),
  lessons: z.number().int().min(1, "Сколько уроков?").max(200),
  priceIls: z.number().int().min(0).max(100_000).nullable(),
  paidAt: isoDay,
  expiresAt: isoDay.nullable(),
  note: z.string().trim().max(500).optional().default(""),
})

/** Noon in Israel on that day, so the day never shifts with the time zone */
const noon = (d: string) => new Date(`${d}T12:00:00+02:00`)

export async function addLessonPackage(input: z.input<typeof addSchema>) {
  const tid = await teacherId()
  if (!tid) return { success: false as const, error: "Нет доступа" }
  const parsed = addSchema.safeParse(input)
  if (!parsed.success) return { success: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте форму" }
  const d = parsed.data
  if (d.expiresAt && d.expiresAt < d.paidAt) return { success: false as const, error: "Срок не может кончаться раньше дня оплаты" }
  const student = await db.studentProfile.findFirst({ where: { id: d.studentId, teacherId: tid }, select: { id: true } })
  if (!student) return { success: false as const, error: "Ученик не найден" }
  await db.lessonPackage.create({
    data: {
      studentId: student.id, lessons: d.lessons, priceIls: d.priceIls,
      paidAt: noon(d.paidAt), expiresAt: d.expiresAt ? noon(d.expiresAt) : null, note: d.note || null,
    },
  })
  refresh(student.id)
  return { success: true as const }
}

/** +1: write a lesson off (a late cancellation, a lesson outside the calendar); −1: give one back */
export async function adjustLessonPackage(packageId: string, delta: 1 | -1, reason?: string) {
  const tid = await teacherId()
  if (!tid) return { success: false as const, error: "Нет доступа" }
  if (delta !== 1 && delta !== -1) return { success: false as const, error: "Ошибка" }
  const pkg = await ownPackage(tid, packageId)
  if (!pkg) return { success: false as const, error: "Пакет не найден" }
  await db.lessonPackageAdjustment.create({
    data: { packageId: pkg.id, delta, reason: reason?.trim().slice(0, 200) || null },
  })
  refresh(pkg.studentId)
  return { success: true as const }
}

/** A package entered by mistake: hidden, kept in the database (soft delete) */
export async function deleteLessonPackage(packageId: string) {
  const tid = await teacherId()
  if (!tid) return { success: false as const, error: "Нет доступа" }
  const pkg = await ownPackage(tid, packageId)
  if (!pkg) return { success: false as const, error: "Пакет не найден" }
  await db.lessonPackage.update({ where: { id: pkg.id }, data: { deletedAt: new Date() } })
  refresh(pkg.studentId)
  return { success: true as const }
}
