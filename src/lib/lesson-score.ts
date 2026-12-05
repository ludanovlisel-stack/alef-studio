/**
 * A lesson's score in percent from the saved answers: the last answer to each exercise counts.
 * Written answers wait for the teacher and are left out. No checked answers — no score.
 */
export function lessonScore(answers: { exerciseId: string; isCorrect: boolean; written?: boolean }[]): number | null {
  const last = new Map<string, boolean>()
  for (const a of answers) if (!a.written) last.set(a.exerciseId, a.isCorrect)
  if (last.size === 0) return null
  const correct = [...last.values()].filter(Boolean).length
  return Math.round((correct / last.size) * 100)
}
