"use server"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { revalidatePath } from "next/cache"

const QUESTIONS_PER_LEVEL = 10
const PASS_THRESHOLD = 5

const LEVEL_ORDER = ["ZERO", "ALEF", "ALEF_PLUS", "BET", "GIMEL", "DALET", "HE", "YAEL"] as const
type HebrewLevel = (typeof LEVEL_ORDER)[number]

function nextLevel(level: HebrewLevel): HebrewLevel | null {
  const idx = LEVEL_ORDER.indexOf(level)
  return idx < LEVEL_ORDER.length - 1 ? LEVEL_ORDER[idx + 1] : null
}

export async function startDiagnostic() {
  const session = await auth()
  if (!session?.user || session.user.role !== "STUDENT") {
    return { success: false, error: "Нет доступа" }
  }

  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
  })
  if (!student) return { success: false, error: "Профиль не найден" }

  // Check if there's already an in-progress session
  const existing = await db.diagnosticSession.findFirst({
    where: { studentId: student.id, status: "IN_PROGRESS" },
  })
  if (existing) return { success: true, data: { sessionId: existing.id } }

  const diagnosticSession = await db.diagnosticSession.create({
    data: {
      studentId: student.id,
      currentLevel: "ZERO",
      status: "IN_PROGRESS",
    },
  })

  // Create first attempt for ZERO level
  const attempt = await db.diagnosticAttempt.create({
    data: {
      sessionId: diagnosticSession.id,
      level: "ZERO",
      questionOrder: 1,
      total: QUESTIONS_PER_LEVEL,
    },
  })

  return { success: true, data: { sessionId: diagnosticSession.id, attemptId: attempt.id } }
}

export async function getDiagnosticQuestion(sessionId: string) {
  const session = await auth()
  if (!session?.user) return null

  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
  })
  if (!student) return null

  const diagSession = await db.diagnosticSession.findFirst({
    where: { id: sessionId, studentId: student.id },
    include: {
      attempts: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: { answers: true },
      },
    },
  })

  if (!diagSession || diagSession.status !== "IN_PROGRESS") return null

  const currentAttempt = diagSession.attempts[0]
  if (!currentAttempt) return null

  const answeredCount = currentAttempt.answers.length
  if (answeredCount >= QUESTIONS_PER_LEVEL) return null

  const answeredQuestionIds = currentAttempt.answers.map((a) => a.questionId)

  const question = await db.diagnosticQuestion.findFirst({
    where: {
      level: currentAttempt.level as never,
      isActive: true,
      id: { notIn: answeredQuestionIds.length > 0 ? answeredQuestionIds : undefined },
    },
    orderBy: { questionNum: "asc" },
  })

  if (!question) return null

  return {
    sessionId: diagSession.id,
    attemptId: currentAttempt.id,
    level: currentAttempt.level,
    questionNumber: answeredCount + 1,
    totalQuestions: QUESTIONS_PER_LEVEL,
    question: {
      id: question.id,
      type: question.type,
      textRu: question.textRu,
      textHe: question.textHe,
      options: question.options as string[] | null,
    },
  }
}

export async function submitDiagnosticAnswer(
  sessionId: string,
  attemptId: string,
  questionId: string,
  answer: string
) {
  const session = await auth()
  if (!session?.user || session.user.role !== "STUDENT") {
    return { success: false, error: "Нет доступа" }
  }

  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
  })
  if (!student) return { success: false, error: "Профиль не найден" }

  const question = await db.diagnosticQuestion.findUnique({
    where: { id: questionId },
  })
  if (!question) return { success: false, error: "Вопрос не найден" }

  const isCorrect =
    answer.trim().toLowerCase() === question.correctAnswer.trim().toLowerCase()

  await db.diagnosticAnswer.create({
    data: {
      attemptId,
      questionId,
      answer,
      isCorrect,
    },
  })

  // Count answers in this attempt
  const attempt = await db.diagnosticAttempt.findUnique({
    where: { id: attemptId },
    include: { answers: true },
  })

  if (!attempt) return { success: false, error: "Попытка не найдена" }

  const totalAnswered = attempt.answers.length
  const correctCount = attempt.answers.filter((a) => a.isCorrect).length

  if (totalAnswered >= QUESTIONS_PER_LEVEL) {
    // Level complete
    const passed = correctCount >= PASS_THRESHOLD

    await db.diagnosticAttempt.update({
      where: { id: attemptId },
      data: {
        score: correctCount,
        passed,
        completedAt: new Date(),
      },
    })

    if (passed) {
      // Try next level
      const diagSession = await db.diagnosticSession.findUnique({
        where: { id: sessionId },
      })
      if (!diagSession) return { success: false, error: "Сессия не найдена" }

      const next = nextLevel(diagSession.currentLevel as HebrewLevel)
      if (next) {
        // Check if there are questions for next level
        const nextQuestionCount = await db.diagnosticQuestion.count({
          where: { level: next as never, isActive: true },
        })

        if (nextQuestionCount >= QUESTIONS_PER_LEVEL) {
          // Move to next level
          await db.diagnosticSession.update({
            where: { id: sessionId },
            data: { currentLevel: next as never },
          })

          const newAttempt = await db.diagnosticAttempt.create({
            data: {
              sessionId,
              level: next as never,
              questionOrder: attempt.questionOrder + 1,
              total: QUESTIONS_PER_LEVEL,
            },
          })

          return {
            success: true,
            data: {
              levelCompleted: true,
              passed: true,
              score: correctCount,
              nextLevel: next,
              nextAttemptId: newAttempt.id,
              isFinished: false,
            },
          }
        }
      }

      // No more levels or no questions — finish
      await finalizeDiagnostic(sessionId, student.id, diagSession.currentLevel as HebrewLevel)
      return {
        success: true,
        data: {
          levelCompleted: true,
          passed: true,
          score: correctCount,
          isFinished: true,
          finalLevel: diagSession.currentLevel,
        },
      }
    } else {
      // Failed this level — finish
      const diagSession = await db.diagnosticSession.findUnique({
        where: { id: sessionId },
      })
      const finalLevel = diagSession?.currentLevel ?? "ZERO"
      await finalizeDiagnostic(sessionId, student.id, finalLevel as HebrewLevel)
      return {
        success: true,
        data: {
          levelCompleted: true,
          passed: false,
          score: correctCount,
          isFinished: true,
          finalLevel,
        },
      }
    }
  }

  return {
    success: true,
    data: {
      isCorrect,
      explanation: question.explanation,
      levelCompleted: false,
      isFinished: false,
    },
  }
}

async function finalizeDiagnostic(
  sessionId: string,
  studentId: string,
  finalLevel: HebrewLevel
) {
  await db.diagnosticSession.update({
    where: { id: sessionId },
    data: {
      status: "COMPLETED",
      finalLevel: finalLevel as never,
      completedAt: new Date(),
    },
  })

  await db.studentProfile.update({
    where: { id: studentId },
    data: { currentLevel: finalLevel as never },
  })

  revalidatePath("/student")
  revalidatePath("/student/diagnostic")
}
