"use server"

import { revalidatePath } from "next/cache"
import { after } from "next/server"
import { z } from "zod"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { findTopic, normalizeTrack } from "@/lib/school-curriculum"
import { normalizeSchoolContent } from "@/lib/school-lessons"
import { generateSchoolLesson, giveSchoolLessons, takeSchoolLesson } from "@/server/services/school-lessons"
import { currentTeacherId, demoBlocked } from "@/server/services/demo"
import { spendAi } from "@/server/services/ai-quota"
import { notifyUser, quote } from "@/server/services/notify"

async function requireTeacher() {
  const session = await auth()
  return session?.user?.role === "TEACHER" ? session.user : null
}

function refresh(id?: string) {
  revalidatePath("/teacher/kids")
  revalidatePath("/student/school")
  if (id) revalidatePath(`/student/school/${id}`)
}

/** The student's grade at school and the bagrut system; both may be empty */
export async function setStudentSchool(studentId: string, grade: number | null, bagrutTrack: string | null) {
  const user = await requireTeacher()
  if (!user) return { success: false, error: "Нет доступа" }
  if (grade !== null && !(Number.isInteger(grade) && grade >= 1 && grade <= 12)) return { success: false, error: "Неизвестный класс" }
  const teacher = await db.teacherProfile.findUnique({ where: { userId: user.id }, select: { id: true } })
  const res = await db.studentProfile.updateMany({
    where: { id: studentId, teacherId: teacher?.id ?? "-" },
    data: { schoolGrade: grade, bagrutTrack: normalizeTrack(bagrutTrack) },
  })
  if (!res.count) return { success: false, error: "Ученик не найден" }
  revalidatePath(`/teacher/students/${studentId}`)
  revalidatePath("/teacher/kids")
  return { success: true }
}

/** Adds school lessons to students one by one, of any class; the ones a student already has are left as they are */
export async function addSchoolLessons(studentIds: string[], lessonIds: string[]) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!(await requireTeacher())) return { success: false as const, error: "Нет доступа" }
  const { students, lessons, fresh } = await giveSchoolLessons((await currentTeacherId()) ?? "-", studentIds, lessonIds)
  if (!students.length) return { success: false as const, error: "Ученик не найден" }
  if (!lessons.length) return { success: false as const, error: "Урок не найден или скрыт от учеников" }
  after(async () => {
    for (const s of students) {
      const mine = lessons.filter((l) => fresh.some((f) => f.studentId === s.id && f.lessonId === l.id))
      if (mine.length) await notifyUser(s.userId, "homework",
        `📘 <b>${mine.length === 1 ? "Новый урок" : "Новые уроки"}</b>\n${mine.map((l) => quote(l.title, 120)).join("\n")}`, { label: "Открыть уроки", path: "/student/school" })
    }
  })
  for (const s of students) revalidatePath(`/teacher/students/${s.id}`)
  revalidatePath("/student", "layout")
  refresh()
  return { success: true as const }
}

/** Takes an added lesson away while the student has not taken it; a result is never deleted */
export async function removeSchoolLesson(studentId: string, lessonId: string) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!(await requireTeacher())) return { success: false as const, error: "Нет доступа" }
  if (!(await takeSchoolLesson((await currentTeacherId()) ?? "-", studentId, lessonId))) return { success: false as const, error: "Ученик уже прошёл этот урок: результат сохранён" }
  revalidatePath(`/teacher/students/${studentId}`)
  revalidatePath("/student", "layout")
  refresh()
  return { success: true as const }
}

/** The student's best result in a lesson; a replay never lowers it */
export async function saveSchoolProgress(lessonId: string, score: number) {
  const session = await auth()
  if (session?.user?.role !== "STUDENT") return { success: false }
  const student = await db.studentProfile.findUnique({ where: { userId: session.user.id }, select: { id: true } })
  if (!student) return { success: false }
  const safe = Math.max(0, Math.min(100, Math.round(score)))
  const key = { studentId_lessonId: { studentId: student.id, lessonId } }
  const prev = await db.schoolLessonProgress.findUnique({ where: key })
  await db.schoolLessonProgress.upsert({
    where: key,
    create: { studentId: student.id, lessonId, bestScore: safe, playedCount: 1 },
    update: { bestScore: Math.max(prev?.bestScore ?? 0, safe), playedCount: { increment: 1 } },
  })
  revalidatePath("/student/school")
  return { success: true }
}

export async function generateSchoolLessonDraft(input: { grade: number; bagrut: boolean; track: string | null; topicId: string | null; topic: string; wishes: string }) {
  if (!(await requireTeacher())) return { success: false as const, error: "Нет доступа" }
  { const over = await spendAi(); if (over) return { success: false as const, error: over } }
  const known = findTopic(input.topicId)
  const topic = (input.topic.trim() || known?.title || "").slice(0, 200)
  if (!topic) return { success: false as const, error: "Выберите тему" }
  if (!input.bagrut && !(input.grade >= 1 && input.grade <= 12)) return { success: false as const, error: "Выберите класс" }
  if (!process.env.ANTHROPIC_API_KEY) return { success: false as const, error: "ИИ не настроен" }
  try {
    const data = await generateSchoolLesson({
      grade: input.bagrut ? 12 : input.grade, bagrut: input.bagrut, track: normalizeTrack(input.track),
      topic, topicHe: known && known.title === topic ? known.he : undefined, wishes: input.wishes.trim().slice(0, 400) || undefined,
    })
    return { success: true as const, data }
  } catch (err) {
    console.error("[school] generate", err)
    return { success: false as const, error: err instanceof Error ? err.message : "Не удалось создать урок" }
  }
}

const saveSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, "Введите название").max(120),
  emoji: z.string().trim().min(1, "Выберите эмодзи").max(16),
  grade: z.number().int().min(1).max(12),
  bagrut: z.boolean(),
  track: z.string().nullable(),
  topicId: z.string().nullable(),
  topic: z.string().trim().min(1, "Напишите тему").max(200),
  sortOrder: z.number().int().min(0).max(10000),
  isActive: z.boolean(),
  content: z.unknown(),
})

export async function saveSchoolLesson(input: z.input<typeof saveSchema>) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!(await requireTeacher())) return { success: false as const, error: "Нет доступа" }
  const parsed = saveSchema.safeParse(input)
  if (!parsed.success) return { success: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте поля" }
  const d = parsed.data
  const content = normalizeSchoolContent(d.content)
  if (!content.intro && !content.tasks.length) return { success: false as const, error: "Добавьте объяснение и задания" }
  if (content.tasks.length < 3) return { success: false as const, error: "Нужно хотя бы 3 задания с правильным ответом" }
  const data = {
    title: d.title, emoji: d.emoji, grade: d.bagrut ? 12 : d.grade, bagrut: d.bagrut, track: d.bagrut ? normalizeTrack(d.track) : null,
    topicId: findTopic(d.topicId) ? d.topicId : null, topic: d.topic, sortOrder: d.sortOrder, isActive: d.isActive, content: content as never,
  }
  const row = d.id ? await db.schoolLesson.update({ where: { id: d.id }, data }) : await db.schoolLesson.create({ data })
  refresh(row.id)
  return { success: true as const, data: { id: row.id } }
}

export async function setSchoolLessonActive(id: string, isActive: boolean) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!(await requireTeacher())) return { success: false, error: "Нет доступа" }
  await db.schoolLesson.update({ where: { id }, data: { isActive } })
  refresh(id)
  return { success: true }
}

export async function deleteSchoolLesson(id: string) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!(await requireTeacher())) return { success: false, error: "Нет доступа" }
  await db.schoolLesson.delete({ where: { id } })
  refresh(id)
  return { success: true }
}
