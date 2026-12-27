import { db } from "@/server/db"
import { DIAG_PASS, sectionOf, weightedScore, type SectionResult } from "@/lib/diagnostic-format"
import { nextStep } from "@/lib/diagnostic-path"
import { HEBREW_LEVELS } from "@/lib/utils"

type HebrewLevel = (typeof HEBREW_LEVELS)[number]

export type LevelFinish =
  | { isFinished: false; passed: boolean; score: number; nextLevel: HebrewLevel; nextAttemptId: string }
  | { isFinished: true; passed: boolean; score: number; finalLevel: HebrewLevel }

/**
 * Every task of a level is answered: its points, and then the next level or the end of the test.
 * A passed level leads up; a failed one leads down when the levels below were not checked (the student began above them).
 * `ready` makes sure the next level has questions.
 */
export async function finishLevel(attemptId: string, studentId: string, ready: (level: HebrewLevel) => Promise<boolean>): Promise<LevelFinish> {
  const attempt = await db.diagnosticAttempt.findUniqueOrThrow({
    where: { id: attemptId },
    include: { answers: { include: { question: { select: { section: true, type: true } } } } },
  })
  const level = attempt.level as HebrewLevel
  const { sessionId } = attempt

  // Points out of 100 by the weights of the exam parts
  const parts: SectionResult[] = attempt.answers.map((a) => {
    const section = sectionOf(a.question.section)
    if (a.question.type === "WRITTEN") return { section, got: (a.points ?? 0) / 100, max: a.points === null ? 0 : 1 }
    return { section, got: a.isCorrect ? 1 : 0, max: 1 }
  })
  const score = weightedScore(parts)
  const passed = score >= DIAG_PASS
  await db.diagnosticAttempt.update({ where: { id: attemptId }, data: { score, total: 100, passed, completedAt: new Date() } })

  const finished = await db.diagnosticAttempt.findMany({
    where: { sessionId, completedAt: { not: null } },
    select: { level: true, passed: true },
  })
  const step = nextStep<HebrewLevel>(HEBREW_LEVELS, new Map(finished.map((a) => [a.level as HebrewLevel, a.passed])), level)

  if (step.go && (await ready(step.go))) {
    const next = step.go
    await db.diagnosticSession.update({ where: { id: sessionId }, data: { currentLevel: next } })
    const created = await db.diagnosticAttempt.create({
      data: { sessionId, level: next, questionOrder: attempt.questionOrder + 1, total: 100 },
    })
    return { isFinished: false, passed, score, nextLevel: next, nextAttemptId: created.id }
  }

  // Nothing more to check: the test ends here, and the student gets the level
  const finalLevel = step.final ?? level
  await db.diagnosticSession.update({ where: { id: sessionId }, data: { status: "COMPLETED", finalLevel, completedAt: new Date() } })
  await db.studentProfile.update({ where: { id: studentId }, data: { currentLevel: finalLevel } })
  return { isFinished: true, passed, score, finalLevel }
}
