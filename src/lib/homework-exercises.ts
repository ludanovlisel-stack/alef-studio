import type { ExerciseData, ExerciseType } from "@/types/exercise"

/** An auto-checked exercise stored inside a homework (HomeworkAssignment.exercises) */
export interface HomeworkDraftExercise {
  key: string
  type: string
  titleRu: string
  instructions: string
  content: unknown
  correctAnswer: unknown
  explanation: string | null
}

/** The stored exercises of a homework, or none when it is an old plain-text one */
export function homeworkExercises(v: unknown): HomeworkDraftExercise[] {
  return Array.isArray(v) ? (v as HomeworkDraftExercise[]).filter((e) => e && typeof e.key === "string" && typeof e.type === "string") : []
}

export function homeworkExerciseData(ex: HomeworkDraftExercise, level = "ALEF"): ExerciseData {
  return {
    id: ex.key, type: ex.type as ExerciseType, level, titleRu: ex.titleRu, instructions: ex.instructions,
    content: ex.content as never, correctAnswer: ex.correctAnswer as never, explanation: ex.explanation, sortOrder: 0,
  }
}

/** What the student sent in an exercise of the homework; pending — a written answer the teacher checks herself */
export interface HomeworkExerciseResult { key: string; isCorrect: boolean; pending?: boolean; answer: unknown }

export interface HomeworkAnswers { text?: string; results?: HomeworkExerciseResult[]; correct?: number; total?: number }

/** An exercise answer as short readable text, for the teacher: «שלום», «כן, לא», «ספר → книга» */
export function formatAnswer(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—"
  if (typeof v !== "object") return String(v)
  if (Array.isArray(v)) return v.map(formatAnswer).join(", ")
  const vals = Object.values(v as Record<string, unknown>)
  if (vals.length === 1) return formatAnswer(vals[0])
  if (vals.every((x) => typeof x !== "object")) return vals.map(String).join(" → ")
  return vals.map(formatAnswer).join("; ")
}
