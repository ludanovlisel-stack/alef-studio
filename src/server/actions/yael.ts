"use server"

import { revalidatePath } from "next/cache"
import { after } from "next/server"
import { z } from "zod"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { normalizeYael, STARTER_THEMES } from "@/lib/yael"
import { generateYaelTest, rewriteYaelQuestion, writeEssayTopic } from "@/server/services/yael"
import { chatgptAvailable } from "@/lib/openai"
import { openOrStartExam, saveExamProgress, submitExam, topUpTests } from "@/server/services/yael-exam"
import { currentTeacherId, demoBlocked } from "@/server/services/demo"
import { spendAi } from "@/server/services/ai-quota"

async function requireTeacher() {
  const session = await auth()
  return session?.user?.role === "TEACHER" ? session.user : null
}

async function currentStudent() {
  const session = await auth()
  if (session?.user?.role !== "STUDENT") return null
  return db.studentProfile.findUnique({ where: { userId: session.user.id }, select: { id: true, yaelPrep: true } })
}

/** Start (or keep) the student exam: an unfinished one comes back as it is, a new one is a test not taken yet */
export async function startYaelExam() {
  const student = await currentStudent()
  if (!student?.yaelPrep) return { success: false as const, error: "Тренировка YAEL не включена" }
  const exam = await openOrStartExam(student.id)
  if (!exam) return { success: false as const, error: "Преподаватель ещё не добавил тренировочные экзамены" }
  // Prepare the next new test while this one is being taken
  if (exam.created) after(() => topUpTests(student.id))
  revalidatePath("/student/yael")
  return { success: true as const, data: { testId: exam.testId } }
}

/** The unfinished exam state, saved as the student works, so it continues on any device */
export async function saveYaelProgress(progress: unknown) {
  const student = await currentStudent()
  if (!student) return { success: false }
  return { success: await saveExamProgress(student.id, progress) }
}

/** The student hands in the exam; scoring happens on the server, against the stored answers */
export async function submitYaelAttempt(answers: Record<string, number>, essayText: string) {
  const student = await currentStudent()
  if (!student?.yaelPrep) return { success: false as const, error: "Тренировка YAEL не включена" }
  const done = await submitExam(student.id, answers, essayText)
  if (!done) return { success: false as const, error: "Экзамен уже сдан" }
  revalidatePath("/student/yael")
  revalidatePath("/teacher/yael")
  return { success: true as const, data: { id: done.id } }
}

export async function setStudentYaelPrep(studentId: string, yaelPrep: boolean) {
  if (!(await requireTeacher())) return { success: false, error: "Нет доступа" }
  const teacherId = await currentTeacherId()
  const res = await db.studentProfile.updateMany({ where: { id: studentId, teacherId: teacherId ?? "-" }, data: { yaelPrep } })
  if (!res.count) return { success: false, error: "Ученик не найден" }
  revalidatePath(`/teacher/students/${studentId}`)
  revalidatePath("/teacher/yael")
  return { success: true }
}

export async function reviewYaelEssay(attemptId: string, essayScore: number, essayFeedback: string) {
  if (!(await requireTeacher())) return { success: false, error: "Нет доступа" }
  const score = Math.max(0, Math.min(10, Math.round(essayScore)))
  const teacherId = await currentTeacherId()
  const own = await db.yaelAttempt.findFirst({ where: { id: attemptId, student: { teacherId: teacherId ?? "-" } }, select: { id: true } })
  if (!own) return { success: false, error: "Работа не найдена" }
  await db.yaelAttempt.update({ where: { id: attemptId }, data: { essayScore: score, essayFeedback: essayFeedback.trim().slice(0, 4000) || null, reviewedAt: new Date() } })
  revalidatePath("/teacher/yael")
  revalidatePath(`/teacher/yael/attempts/${attemptId}`)
  revalidatePath(`/student/yael/attempts/${attemptId}`)
  return { success: true }
}

/** A new practice test from ChatGPT, saved hidden so the teacher reviews it first */
export async function generateYaelTestDraft(themes: string[], wish = "") {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!(await requireTeacher())) return { success: false as const, error: "Нет доступа" }
  { const over = await spendAi(); if (over) return { success: false as const, error: over } }
  if (!chatgptAvailable()) return { success: false as const, error: "ChatGPT не подключён" }
  const count = await db.yaelTest.count()
  const list = themes.map((t) => t.trim()).filter(Boolean).slice(0, 3)
  const use = list.length === 3 ? list : STARTER_THEMES[count % STARTER_THEMES.length]
  try {
    const content = await generateYaelTest(use, wish.trim().slice(0, 500))
    const row = await db.yaelTest.create({
      data: { title: `Тренировочный тест ${count + 1}`, sortOrder: (count + 1) * 10, isActive: false, content: content as never },
    })
    revalidatePath("/teacher/yael")
    return { success: true as const, data: { id: row.id } }
  } catch (err) {
    console.error("[yael] generate", err)
    return { success: false as const, error: err instanceof Error ? err.message : "Не удалось создать тест" }
  }
}

export async function setYaelTestActive(id: string, isActive: boolean) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!(await requireTeacher())) return { success: false, error: "Нет доступа" }
  await db.yaelTest.update({ where: { id }, data: { isActive } })
  revalidatePath("/teacher/yael")
  revalidatePath("/student/yael")
  return { success: true }
}

export async function deleteYaelTest(id: string) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!(await requireTeacher())) return { success: false, error: "Нет доступа" }
  await db.yaelTest.delete({ where: { id } })
  revalidatePath("/teacher/yael")
  revalidatePath("/student/yael")
  return { success: true }
}

const questionPatch = z.object({
  stem: z.string().trim().min(1),
  options: z.array(z.string().trim().min(1)).length(4),
  answer: z.number().int().min(0).max(3),
  explanation: z.string().trim(),
})

/** Fix one question of a test after review */
export async function updateYaelQuestion(testId: string, questionId: string, patch: z.input<typeof questionPatch>) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!(await requireTeacher())) return { success: false, error: "Нет доступа" }
  const parsed = questionPatch.safeParse(patch)
  if (!parsed.success) return { success: false, error: "Заполните вопрос, 4 варианта и правильный ответ" }
  const test = await db.yaelTest.findUnique({ where: { id: testId } })
  if (!test) return { success: false, error: "Тест не найден" }
  const content = normalizeYael(test.content)
  let found = false
  content.sections = content.sections.map((sec) => ({
    ...sec,
    questions: sec.questions.map((q) => (q.id === questionId ? ((found = true), { ...q, ...parsed.data }) : q)),
  }))
  if (!found) return { success: false, error: "Вопрос не найден" }
  await db.yaelTest.update({ where: { id: testId }, data: { content: content as never } })
  revalidatePath(`/teacher/yael/tests/${testId}`)
  return { success: true }
}

/** Remove a question that can't be fixed */
export async function deleteYaelQuestion(testId: string, questionId: string) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!(await requireTeacher())) return { success: false, error: "Нет доступа" }
  const test = await db.yaelTest.findUnique({ where: { id: testId } })
  if (!test) return { success: false, error: "Тест не найден" }
  const content = normalizeYael(test.content)
  content.sections = content.sections.map((sec) => ({ ...sec, questions: sec.questions.filter((q) => q.id !== questionId) }))
  await db.yaelTest.update({ where: { id: testId }, data: { content: content as never } })
  revalidatePath(`/teacher/yael/tests/${testId}`)
  return { success: true }
}

/** ChatGPT rewrites one question; nothing is saved until the teacher presses «Сохранить» */
export async function redoYaelQuestionWithChatGPT(testId: string, questionId: string, wish: string) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!(await requireTeacher())) return { success: false as const, error: "Нет доступа" }
  { const over = await spendAi(); if (over) return { success: false as const, error: over } }
  if (!chatgptAvailable()) return { success: false as const, error: "ChatGPT не подключён" }
  const test = await db.yaelTest.findUnique({ where: { id: testId } })
  if (!test) return { success: false as const, error: "Тест не найден" }
  const content = normalizeYael(test.content)
  const section = content.sections.find((sec) => sec.questions.some((q) => q.id === questionId))
  const question = section?.questions.find((q) => q.id === questionId)
  if (!section || !question) return { success: false as const, error: "Вопрос не найден" }
  try {
    const next = await rewriteYaelQuestion(section, question, wish.trim().slice(0, 500))
    return { success: true as const, data: { stem: next.stem, options: next.options, answer: next.answer, explanation: next.explanation } }
  } catch (err) {
    console.error("[yael] redo question", err)
    return { success: false as const, error: err instanceof Error ? err.message : "Не удалось переписать вопрос" }
  }
}

/** Fix a reading passage: one line of the exam booklet per line */
export async function updateYaelPassage(testId: string, sectionIndex: number, passageIndex: number, text: string) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!(await requireTeacher())) return { success: false, error: "Нет доступа" }
  const clean = text.split("\n").map((l) => l.trim()).filter(Boolean).join("\n")
  if (!clean) return { success: false, error: "Текст пустой" }
  const test = await db.yaelTest.findUnique({ where: { id: testId } })
  if (!test) return { success: false, error: "Тест не найден" }
  const content = normalizeYael(test.content)
  const sec = content.sections[sectionIndex]
  if (!sec || passageIndex < 0 || passageIndex >= sec.passages.length) return { success: false, error: "Текст не найден" }
  sec.passages[passageIndex] = clean.slice(0, 5000)
  await db.yaelTest.update({ where: { id: testId }, data: { content: content as never } })
  revalidatePath(`/teacher/yael/tests/${testId}`)
  return { success: true }
}

/** Save the essay topic, or ask ChatGPT for a new one (returned for review, not saved) */
export async function updateYaelEssayTopic(testId: string, topic: string) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!(await requireTeacher())) return { success: false, error: "Нет доступа" }
  const clean = topic.trim().slice(0, 600)
  if (!clean) return { success: false, error: "Тема пустая" }
  const test = await db.yaelTest.findUnique({ where: { id: testId } })
  if (!test) return { success: false, error: "Тест не найден" }
  const content = normalizeYael(test.content)
  content.essay.topic = clean
  await db.yaelTest.update({ where: { id: testId }, data: { content: content as never } })
  revalidatePath(`/teacher/yael/tests/${testId}`)
  return { success: true }
}

export async function newEssayTopicWithChatGPT(wish: string) {
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!(await requireTeacher())) return { success: false as const, error: "Нет доступа" }
  { const over = await spendAi(); if (over) return { success: false as const, error: over } }
  if (!chatgptAvailable()) return { success: false as const, error: "ChatGPT не подключён" }
  const used = await db.yaelTest.findMany({ select: { content: true } })
  const avoid = used.map((r) => normalizeYael(r.content).essay.topic).filter(Boolean)
  try {
    return { success: true as const, data: { topic: await writeEssayTopic(avoid, wish.trim().slice(0, 300), true) } }
  } catch (err) {
    return { success: false as const, error: err instanceof Error ? err.message : "Не удалось придумать тему" }
  }
}
