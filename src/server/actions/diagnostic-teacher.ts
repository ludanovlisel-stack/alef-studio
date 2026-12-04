"use server"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { currentTeacherId, demoBlocked } from "@/server/services/demo"
import { HEBREW_LEVELS } from "@/lib/utils"
import { rewriteQuestion, writeLevelQuestions } from "@/server/services/diagnostic-ai"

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

// ─── The diagnostic questions themselves: the teacher sees and edits them ────────────

const questionInput = z.object({
  textRu: z.string().trim().min(1, "Напишите вопрос"),
  textHe: z.string().trim().optional(),
  options: z.array(z.string().trim()).transform((o) => o.filter(Boolean)).pipe(z.array(z.string()).min(2, "Нужно хотя бы два варианта ответа")),
  correctAnswer: z.string().trim().min(1, "Отметьте правильный ответ"),
  explanation: z.string().trim().optional(),
}).refine((q) => q.options.includes(q.correctAnswer), { message: "Правильный ответ должен быть одним из вариантов" })
  .refine((q) => new Set(q.options).size === q.options.length, { message: "Варианты ответа не должны повторяться" })

type QuestionInput = z.input<typeof questionInput>

async function canEditQuestions() {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return "Нет доступа"
  return demoBlocked()
}

function refreshQuestions() {
  revalidatePath("/teacher/diagnostics/questions")
}

export async function saveDiagnosticQuestion(id: string, input: QuestionInput) {
  const denied = await canEditQuestions()
  if (denied) return { success: false as const, error: denied }
  const parsed = questionInput.safeParse(input)
  if (!parsed.success) return { success: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте вопрос" }
  const q = parsed.data
  await db.diagnosticQuestion.update({
    where: { id },
    data: { textRu: q.textRu, textHe: q.textHe || null, options: q.options, correctAnswer: q.correctAnswer, explanation: q.explanation || null },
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
      level: level as never, questionNum: (last?.questionNum ?? 0) + 1, type: "SINGLE_CHOICE",
      textRu: q.textRu, textHe: q.textHe || null, options: q.options, correctAnswer: q.correctAnswer, explanation: q.explanation || null,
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
export async function draftLevelWithChatGPT(level: string, wish: string, count = 10) {
  const denied = await canEditQuestions()
  if (denied) return { success: false as const, error: denied }
  const lv = asLevel(level)
  if (!lv) return { success: false as const, error: "Неизвестный уровень" }
  try {
    const questions = await writeLevelQuestions(lv, Math.min(15, Math.max(1, count)), wish.trim().slice(0, 1000))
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
          level: lv as never, questionNum: ++n, type: "SINGLE_CHOICE",
          textRu: q.textRu, textHe: q.textHe || null, options: q.options, correctAnswer: q.correctAnswer, explanation: q.explanation || null,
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
  const lv = asLevel(level)
  if (!lv) return { success: false as const, error: "Неизвестный уровень" }
  const others = await db.diagnosticQuestion.findMany({
    where: { level: lv as never, isActive: true, ...(exceptId ? { id: { not: exceptId } } : {}) },
    orderBy: { questionNum: "asc" },
    select: { textRu: true, textHe: true },
  })
  try {
    const question = await rewriteQuestion(lv, {
      textRu: current.textRu ?? "", textHe: current.textHe ?? "", options: (current.options ?? []).filter(Boolean),
      correctAnswer: current.correctAnswer ?? "", explanation: current.explanation ?? "",
    }, others.map((o) => [o.textRu, o.textHe].filter(Boolean).join(" — ")), wish.trim().slice(0, 1000))
    return { success: true as const, question }
  } catch (e) {
    return { success: false as const, error: e instanceof Error ? e.message : "ChatGPT не ответил" }
  }
}
