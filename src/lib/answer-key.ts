import type { ExerciseType } from "@/types/exercise"

/**
 * The answer key a student's page may carry before the student answers: the same shape
 * (lists keep their length, so the exercise draws as before) with every value emptied.
 * The real key comes from the server together with the result of the counted answer.
 * A phrase to say aloud is the task itself, not its answer: SPEAK and a spoken dialogue keep it,
 * since the page checks the speech line by line as the student talks.
 * (audit 12.12.2026, B-03: the lesson page used to carry the right answers)
 */
export function hiddenAnswerKey(type: ExerciseType | string, key: unknown, content?: unknown): unknown {
  if (type === "SPEAK") return key
  if (type === "DIALOGUE" && (content as { spoken?: unknown } | null)?.spoken) return key
  return emptied(key)
}

function emptied(value: unknown): unknown {
  if (typeof value === "string") return ""
  if (typeof value === "number") return 0
  if (typeof value === "boolean") return false
  if (Array.isArray(value)) return value.map(emptied)
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, emptied(v)]))
  }
  return value ?? null
}
