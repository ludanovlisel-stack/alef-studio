"use server"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { currentTeacherId, demoBlocked } from "@/server/services/demo"
import { HEBREW_LEVELS } from "@/lib/utils"
import { gradeWriting, rewriteQuestion, writeLevelQuestions } from "@/server/services/diagnostic-ai"
import { saveShownTest } from "@/server/services/diagnostic-show"
import { spendAi } from "@/server/services/ai-quota"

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

  if (!asLevel(input.adjustedLevel)) return { success: false, error: "Неизвестный уровень" }
  const note = typeof input.note === "string" ? input.note.trim().slice(0, 2000) : ""

  // Verify this student belongs to this teacher (teacherId is her teacher profile, not her sign-in)
  const teacherId = await currentTeacherId()
  const student = teacherId ? await db.studentProfile.findUnique({
    where: { id: input.studentId, teacherId },
  }) : null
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
        adjustmentNote: note || null,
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

// ─── The diagnostic questions themselves: the teacher sees and edits them ────────────

const questionInput = z.object({
  kind: z.enum(["choice", "fill", "writing"]).default("choice"),
  section: z.enum(["LANGUAGE", "READING", "WRITING"]).optional(),
  textRu: z.string().trim().min(1, "Напишите задание"),
  textHe: z.string().trim().optional(),
  passage: z.string().trim().optional(),
  options: z.array(z.string().trim()).default([]).transform((o) => o.filter(Boolean)),
  correctAnswer: z.string().trim().min(1, "Укажите правильный ответ"),
  accepted: z.array(z.string().trim()).default([]).transform((o) => o.filter(Boolean)),
  explanation: z.string().trim().optional(),
}).superRefine((q, ctx) => {
  const fail = (message: string) => ctx.addIssue({ code: "custom", message })
  if (q.kind === "choice") {
    if (q.options.length < 2) fail("Нужно хотя бы два варианта ответа")
    else if (!q.options.includes(q.correctAnswer)) fail("Правильный ответ должен быть одним из вариантов")
    else if (new Set(q.options).size !== q.options.length) fail("Варианты ответа не должны повторяться")
  }
  if (q.section === "READING" && q.kind !== "writing" && !q.passage) fail("Вставьте текст для чтения")
})

type QuestionInput = z.input<typeof questionInput>

async function canEditQuestions() {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return "Нет доступа"
  return demoBlocked()
}

function refreshQuestions() {
  revalidatePath("/teacher/diagnostics/questions")
}

/** The form of the editor as the columns of a question: a fill-in keeps its other accepted spellings in options */
function questionData(q: z.output<typeof questionInput>) {
  const section = q.kind === "writing" ? "WRITING" : q.section === "READING" ? "READING" : "LANGUAGE"
  return {
    type: (q.kind === "writing" ? "WRITTEN" : q.kind === "fill" ? "FILL_BLANK" : "SINGLE_CHOICE") as "WRITTEN" | "FILL_BLANK" | "SINGLE_CHOICE",
    section,
    passage: section === "READING" ? q.passage || null : null,
    textRu: q.textRu,
    textHe: q.textHe || null,
    options: q.kind === "choice" ? q.options : q.kind === "fill" ? q.accepted.filter((a) => a !== q.correctAnswer) : [],
    correctAnswer: q.correctAnswer,
    explanation: q.kind === "writing" ? null : q.explanation || null,
  }
}

export async function saveDiagnosticQuestion(id: string, input: QuestionInput) {
  const denied = await canEditQuestions()
  if (denied) return { success: false as const, error: denied }
  const parsed = questionInput.safeParse(input)
  if (!parsed.success) return { success: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте вопрос" }
  const q = parsed.data
  await db.diagnosticQuestion.update({
    where: { id },
    data: questionData(q),
  })
  refreshQuestions()
  return { success: true as const }
}

export async function addDiagnosticQuestion(level: string, input: QuestionInput) {
  const denied = await canEditQuestions()
  if (denied) return { success: false as const, error: denied }
  if (!(HEBREW_LEVELS as readonly string[]).includes(level)) return { success: false as const, error: "Неизвестный уровень" }
  const parsed = questionInput.safeParse(input)
  if (!parsed.success) return { success: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте вопрос" }
  const q = parsed.data
  const last = await db.diagnosticQuestion.findFirst({ where: { level: level as never }, orderBy: { questionNum: "desc" }, select: { questionNum: true } })
  await db.diagnosticQuestion.create({
    data: {
      level: level as never, questionNum: (last?.questionNum ?? 0) + 1, ...questionData(q),
    },
  })
  refreshQuestions()
  return { success: true as const }
}

/** Switched off, not deleted: answers students already gave still point to it */
export async function setDiagnosticQuestionActive(id: string, isActive: boolean) {
  const denied = await canEditQuestions()
  if (denied) return { success: false as const, error: denied }
  if (!isActive) {
    const q = await db.diagnosticQuestion.findUnique({ where: { id }, select: { level: true } })
    const left = q ? await db.diagnosticQuestion.count({ where: { level: q.level, isActive: true } }) : 0
    if (left <= 2) return { success: false as const, error: "На уровне должно остаться хотя бы два вопроса" }
  }
  await db.diagnosticQuestion.update({ where: { id }, data: { isActive } })
  refreshQuestions()
  return { success: true as const }
}

// ─── ChatGPT writes and reworks the questions; nothing is saved until the teacher says so ──────

function asLevel(level: string) {
  return (HEBREW_LEVELS as readonly string[]).includes(level) ? (level as (typeof HEBREW_LEVELS)[number]) : null
}

/** A new set of questions for a level, shown to the teacher first */
export async function draftLevelWithChatGPT(level: string, wish: string) {
  const denied = await canEditQuestions()
  if (denied) return { success: false as const, error: denied }
  { const over = await spendAi(); if (over) return { success: false as const, error: over } }
  const lv = asLevel(level)
  if (!lv) return { success: false as const, error: "Неизвестный уровень" }
  try {
    const questions = await writeLevelQuestions(lv, wish.trim().slice(0, 1000))
    return { success: true as const, questions }
  } catch (e) {
    return { success: false as const, error: e instanceof Error ? e.message : "ChatGPT не ответил" }
  }
}

/** The teacher accepted the drafted questions: they replace the level's questions (the old ones are switched off) or are added */
export async function saveDraftedQuestions(level: string, questions: QuestionInput[], mode: "replace" | "add") {
  const denied = await canEditQuestions()
  if (denied) return { success: false as const, error: denied }
  const lv = asLevel(level)
  if (!lv) return { success: false as const, error: "Неизвестный уровень" }
  const parsed = questions.map((q) => questionInput.safeParse(q))
  const bad = parsed.findIndex((p) => !p.success)
  if (bad >= 0) return { success: false as const, error: `Вопрос ${bad + 1}: ${parsed[bad].error?.issues[0]?.message ?? "проверьте его"}` }
  if (!parsed.length) return { success: false as const, error: "Нет вопросов" }

  const last = await db.diagnosticQuestion.findFirst({ where: { level: lv as never }, orderBy: { questionNum: "desc" }, select: { questionNum: true } })
  let n = last?.questionNum ?? 0
  await db.$transaction([
    ...(mode === "replace" ? [db.diagnosticQuestion.updateMany({ where: { level: lv as never, isActive: true }, data: { isActive: false } })] : []),
    ...parsed.map((p) => {
      const q = p.data!
      return db.diagnosticQuestion.create({
        data: {
          level: lv as never, questionNum: ++n, ...questionData(q),
        },
      })
    }),
  ])
  refreshQuestions()
  return { success: true as const }
}

/** One question reworked by ChatGPT from what is in the form now; it comes back into the form, not saved */
export async function redoQuestionWithChatGPT(level: string, current: QuestionInput, wish: string, exceptId: string | null) {
  const denied = await canEditQuestions()
  if (denied) return { success: false as const, error: denied }
  { const over = await spendAi(); if (over) return { success: false as const, error: over } }
  const lv = asLevel(level)
  if (!lv) return { success: false as const, error: "Неизвестный уровень" }
  const others = await db.diagnosticQuestion.findMany({
    where: { level: lv as never, isActive: true, ...(exceptId ? { id: { not: exceptId } } : {}) },
    orderBy: { questionNum: "asc" },
    select: { textRu: true, textHe: true },
  })
  try {
    const kind = current.kind ?? "choice"
    const question = await rewriteQuestion(lv, {
      kind,
      section: kind === "writing" ? "WRITING" : current.section === "READING" ? "READING" : "LANGUAGE",
      textRu: current.textRu ?? "", textHe: current.textHe ?? "", passage: current.passage ?? "",
      options: (current.options ?? []).filter(Boolean), accepted: (current.accepted ?? []).filter(Boolean),
      correctAnswer: current.correctAnswer ?? "", explanation: current.explanation ?? "",
    }, others.map((o) => [o.textRu, o.textHe].filter(Boolean).join(" — ")), wish.trim().slice(0, 1000))
    return { success: true as const, question }
  } catch (e) {
    return { success: false as const, error: e instanceof Error ? e.message : "ChatGPT не ответил" }
  }
}

/** «Провести с учеником»: the writing task of the on-screen test graded by ChatGPT; nothing is saved */
export async function gradeShowWriting(questionId: string, text: string) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return { success: false as const, error: "Нет доступа" }
  { const over = await spendAi(); if (over) return { success: false as const, error: over } }
  const body = text.trim()
  if (!body) return { success: false as const, error: "Текст пустой" }
  const q = await db.diagnosticQuestion.findUnique({ where: { id: questionId }, select: { level: true, textRu: true, textHe: true, correctAnswer: true, type: true } })
  const lv = q ? asLevel(q.level) : null
  if (!q || !lv || q.type !== "WRITTEN") return { success: false as const, error: "Задание не найдено" }
  try {
    const graded = await gradeWriting(lv, { textRu: q.textRu, textHe: q.textHe, criteria: q.correctAnswer }, body)
    return { success: true as const, ...graded }
  } catch (e) {
    return { success: false as const, error: e instanceof Error ? e.message : "ChatGPT не ответил" }
  }
}

const shownTest = z.object({
  finalLevel: z.enum(HEBREW_LEVELS),
  levels: z.array(z.object({
    level: z.enum(HEBREW_LEVELS),
    passed: z.boolean(),
    answers: z.array(z.object({
      questionId: z.string().min(1).max(60),
      answer: z.string().max(3000),
      right: z.boolean(),
      grade: z.number().int().min(0).max(100).optional(),
      comment: z.string().max(3000).optional(),
    })).max(100),
  })).max(HEBREW_LEVELS.length),
})

/** «Провести с учеником»: the result of the on-screen test goes to the card of the teacher's own student */
export async function saveShowDiagnostic(studentId: string, input: z.input<typeof shownTest>) {
  const teacherId = await currentTeacherId()
  if (!teacherId) return { success: false, error: "Нет доступа" }
  const parsed = shownTest.safeParse(input)
  if (!parsed.success || typeof studentId !== "string") return { success: false, error: "Не получилось прочитать результат теста" }
  const student = await db.studentProfile.findFirst({ where: { id: studentId, teacherId }, select: { id: true } })
  if (!student) return { success: false, error: "Ученик не найден" }
  const res = await saveShownTest(student.id, parsed.data)
  if (res.success) {
    revalidatePath(`/teacher/diagnostics/${student.id}`)
    revalidatePath("/teacher/diagnostics")
  }
  return res
}
