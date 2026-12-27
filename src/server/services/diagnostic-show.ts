import { db } from "@/server/db"
import { DIAG_PASS, sectionOf, weightedScore, type SectionResult } from "@/lib/diagnostic-format"
import type { HEBREW_LEVELS } from "@/lib/utils"

type HebrewLevel = (typeof HEBREW_LEVELS)[number]

export interface ShownAnswer { questionId: string; answer: string; right: boolean; grade?: number; comment?: string }
export interface ShownTest {
  finalLevel: HebrewLevel
  /** The levels that were finished, in the order they were asked. `passed` is false for a level the teacher stopped at */
  levels: Array<{ level: HebrewLevel; passed: boolean; answers: ShownAnswer[] }>
}

/**
 * The on-screen test kept in the student's card like a test the student took alone: the result, every answer and
 * the student's new level. A test the student had begun and not finished is closed.
 */
export async function saveShownTest(studentId: string, test: ShownTest): Promise<{ success: boolean; error?: string }> {
  const ids = [...new Set(test.levels.flatMap((l) => l.answers.map((a) => a.questionId)))]
  const questions = await db.diagnosticQuestion.findMany({ where: { id: { in: ids } }, select: { id: true, level: true, section: true, type: true } })
  const byId = new Map(questions.map((q) => [q.id, q]))
  if (test.levels.some((l) => l.answers.some((a) => byId.get(a.questionId)?.level !== l.level))) {
    return { success: false, error: "Вопросы теста изменились. Обновите страницу и проведите тест заново" }
  }

  const now = new Date()
  await db.$transaction([
    db.diagnosticSession.updateMany({ where: { studentId, status: "IN_PROGRESS" }, data: { status: "ABANDONED" } }),
    db.diagnosticSession.create({
      data: {
        studentId, status: "COMPLETED", currentLevel: test.finalLevel, finalLevel: test.finalLevel, completedAt: now,
        attempts: {
          create: test.levels.map((l, i) => {
            const parts: SectionResult[] = l.answers.flatMap((a) => {
              const q = byId.get(a.questionId)!
              if (q.type === "WRITTEN") return a.grade === undefined ? [] : [{ section: sectionOf(q.section), got: a.grade / 100, max: 1 }]
              return [{ section: sectionOf(q.section), got: a.right ? 1 : 0, max: 1 }]
            })
            const score = weightedScore(parts)
            return {
              level: l.level, questionOrder: i + 1, score, total: 100, passed: l.passed && score >= DIAG_PASS, completedAt: now,
              // One moment for all would mix up their order on the pages
              createdAt: new Date(now.getTime() + i),
              answers: {
                create: l.answers.map((a, n) => {
                  const written = byId.get(a.questionId)!.type === "WRITTEN"
                  return {
                    questionId: a.questionId, answer: a.answer, isCorrect: a.right, createdAt: new Date(now.getTime() + n),
                    points: written ? a.grade ?? null : null, feedback: written ? a.comment ?? null : null,
                  }
                }),
              },
            }
          }),
        },
      },
    }),
    db.studentProfile.update({ where: { id: studentId }, data: { currentLevel: test.finalLevel } }),
  ])
  return { success: true }
}
