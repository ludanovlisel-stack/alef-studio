/**
 * A lesson's score in percent from the saved answers, oldest first: the first answer to each exercise counts,
 * so answering again after seeing the right answer changes nothing (audit 12.12.2026, B-02).
 * Written answers wait for the teacher and are left out. No checked answers — no score.
 */
export function lessonScore(answers: { exerciseId: string; isCorrect: boolean; written?: boolean }[]): number | null {
  const first = new Map<string, boolean>()
  for (const a of answers) if (!a.written && !first.has(a.exerciseId)) first.set(a.exerciseId, a.isCorrect)
  if (first.size === 0) return null
  const correct = [...first.values()].filter(Boolean).length
  return Math.round((correct / first.size) * 100)
}
