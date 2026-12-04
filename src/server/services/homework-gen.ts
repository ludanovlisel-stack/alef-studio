import { db } from "@/server/db"
import { generateJson, exerciseRecord } from "@/lib/ai-json"
import { generateLessonExercises } from "@/lib/exercise-gen"
import { asLessonMaterial, type LessonMaterial } from "@/lib/lesson-method"
import { tiptapTexts } from "@/lib/proofread"
import { getLevelLabel } from "@/lib/utils"
import type { HomeworkDraftExercise } from "@/lib/homework-exercises"

// Homework from the lessons a student has done: the same mix of exercise kinds as in lessons
// (auto-checked), plus one short written task the teacher reads.

export interface HomeworkLessonOption { id: string; titleRu: string; level: string; passedAt: string | null }

/** The student's lessons (assigned and from enrolled courses), the passed ones first, latest first */
export async function lessonsForHomework(studentId: string): Promise<HomeworkLessonOption[]> {
  const [assignments, enrollments, events] = await Promise.all([
    db.lessonAssignment.findMany({
      where: { studentId },
      include: {
        lesson: { select: { id: true, titleRu: true, level: true, deletedAt: true } },
        attempts: { where: { isPreview: false, completedAt: { not: null } }, select: { completedAt: true }, orderBy: { completedAt: "desc" }, take: 1 },
      },
    }),
    db.enrollment.findMany({
      where: { studentId, isActive: true },
      include: { course: { include: { lessons: { orderBy: { position: "asc" }, include: { lesson: { select: { id: true, titleRu: true, level: true, deletedAt: true } } } } } } },
    }),
    db.calendarEvent.findMany({ where: { studentId, status: "COMPLETED", lessonId: { not: null } }, select: { lessonId: true, endAt: true } }),
  ])

  const byId = new Map<string, HomeworkLessonOption>()
  const passed = (id: string, at: Date | null | undefined) => {
    const o = byId.get(id)
    if (o && at && (!o.passedAt || o.passedAt < at.toISOString())) o.passedAt = at.toISOString()
  }
  for (const a of assignments) {
    if (a.lesson.deletedAt) continue
    byId.set(a.lesson.id, { id: a.lesson.id, titleRu: a.lesson.titleRu, level: a.lesson.level, passedAt: null })
    passed(a.lesson.id, a.completedAt ?? a.attempts[0]?.completedAt ?? (a.status === "COMPLETED" ? a.assignedAt : null))
  }
  for (const e of enrollments) {
    for (const lp of e.course.lessons) {
      if (lp.lesson.deletedAt || byId.has(lp.lesson.id)) continue
      byId.set(lp.lesson.id, { id: lp.lesson.id, titleRu: lp.lesson.titleRu, level: lp.lesson.level, passedAt: null })
    }
  }
  for (const ev of events) if (ev.lessonId) passed(ev.lessonId, ev.endAt)

  const all = [...byId.values()]
  return [
    ...all.filter((l) => l.passedAt).sort((a, b) => (b.passedAt! > a.passedAt! ? 1 : -1)),
    ...all.filter((l) => !l.passedAt),
  ]
}

const TASK_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "writingTask"],
  properties: { title: { type: "string" }, writingTask: { type: "string" } },
}

/** A draft for the teacher to look through; nothing is saved here */
export async function homeworkDraft(opts: { level: string; lessonIds: string[]; count: number }) {
  const lessons = await db.lesson.findMany({
    where: { id: { in: opts.lessonIds }, deletedAt: null },
    select: { id: true, titleRu: true, aiContext: true, content: true },
  })
  if (!lessons.length) throw new Error("Выберите хотя бы один урок")

  // One shared vocabulary from all chosen lessons; lessons written by hand give their text instead
  const material: LessonMaterial = { vocabulary: [], phrases: [] }
  const texts: string[] = []
  for (const l of lessons) {
    const m = asLessonMaterial(l.aiContext)
    if (m) {
      material.vocabulary.push(...m.vocabulary)
      material.phrases.push(...m.phrases)
    } else {
      texts.push(`Урок «${l.titleRu}»:\n${tiptapTexts(l.content).join("\n").slice(0, 3000)}`)
    }
  }
  const titles = lessons.map((l) => `«${l.titleRu}»`).join(", ")
  const context = `\n\nЭТО ДОМАШНЕЕ ЗАДАНИЕ на повторение пройденных уроков: ${titles}. Ученик делает его сам дома, без преподавателя: задания понятны без объяснений, только материал этих уроков.${texts.length ? `\n\nТЕКСТ УРОКОВ:\n${texts.join("\n\n")}` : ""}`
  const levelDesc = getLevelLabel(opts.level, "ru")

  const [exercises, task] = await Promise.all([
    generateLessonExercises({
      count: opts.count, level: opts.level, title: `Домашнее задание: ${titles}`, topic: titles,
      material: material.vocabulary.length || material.phrases.length ? material : null,
      context, exclude: ["written"],
    }),
    generateJson<{ title: string; writingTask: string }>({
      model: "claude-sonnet-5-5", maxTokens: 1500, effort: "low", schema: TASK_SCHEMA,
      prompt: `Ты преподаватель иврита. Ученик уровня ${levelDesc} прошёл уроки ${titles}.${material.vocabulary.length ? `\nСлова уроков: ${material.vocabulary.map((w) => `${w.he} — ${w.ru}`).join("; ")}` : ""}${texts.length ? `\n${texts.join("\n").slice(0, 3000)}` : ""}
Придумай:
- title — короткое название домашнего задания по-русски (до 6 слов, без кавычек), например «Повторяем знакомство и семью»;
- writingTask — одно небольшое письменное задание по-русски, которое ученик выполнит на иврите в поле ответа: что написать и сколько (для начальных уровней 2–4 коротких предложения, для продвинутых — 5–8), с опорой на слова уроков. 2–3 предложения, без ответа и без английского.`,
    }),
  ])

  return {
    title: task?.title?.trim() || `Домашнее задание: ${lessons[0].titleRu}`,
    instructions: task?.writingTask?.trim() || "",
    exercises: exercises.map((ex, i): HomeworkDraftExercise => {
      const r = exerciseRecord(ex)
      return { key: `ex${i}`, type: r.type, titleRu: r.titleRu, instructions: r.instructions, content: r.content, correctAnswer: r.correctAnswer, explanation: r.explanation }
    }),
  }
}
