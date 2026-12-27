// The children's test: the teacher shares the screen, the child answers aloud, the teacher marks.
// Three age groups with four steps each, and pupils of an Israeli school, where a step is a grade.
import { gradeLabel } from "@/lib/school-curriculum"

export const KIDS_GROUPS = [
  { key: "age6", label: "6–8 лет" },
  { key: "age9", label: "9–12 лет" },
  { key: "age13", label: "13–17 лет" },
  { key: "school", label: "Израильская школа" },
] as const
export type KidsGroup = (typeof KIDS_GROUPS)[number]["key"]

export const KIDS_PARTS = [
  { key: "WORDS", label: "Слова и слух" },
  { key: "SPEAKING", label: "Разговор" },
  { key: "READING", label: "Буквы и чтение" },
  { key: "GRAMMAR", label: "Грамматика" },
] as const
export type KidsPart = (typeof KIDS_PARTS)[number]["key"]

export const STEP_NAMES = ["Начинает", "Знает слова", "Говорит фразами", "Говорит свободно"] as const

/** A step is passed from half of the points, as in the adults' test */
export const KIDS_PASS = 50

export function asKidsGroup(v: unknown): KidsGroup | null {
  return KIDS_GROUPS.find((g) => g.key === v)?.key ?? null
}

export function stepsOf(group: KidsGroup): number[] {
  return Array.from({ length: group === "school" ? 12 : STEP_NAMES.length }, (_, i) => i + 1)
}

export function stepLabel(group: string, step: number) {
  return group === "school" ? gradeLabel(step) : STEP_NAMES[step - 1] ?? `Ступень ${step}`
}

export function groupLabel(group: string) {
  return KIDS_GROUPS.find((g) => g.key === group)?.label ?? ""
}

export interface KidsTask {
  part: KidsPart
  kind: "choice" | "oral"
  /** An emoji picture, as in the picture lessons */
  picture: string
  textRu: string
  textHe: string
  /** What the child only hears */
  say: string
  passage: string
  options: string[]
  /** choice: the right option; oral: an example of a good answer */
  correctAnswer: string
}

export interface KidsTaskRow extends KidsTask { id: string; audioUrl: string | null }

/** By oneself, with a hint, not yet */
export type KidsMark = 1 | 0.5 | 0

export interface KidsStepResult {
  step: number
  passed: boolean
  score: number
  parts: Partial<Record<KidsPart, number>>
  answers: Array<{ part: KidsPart; task: string; he: string; answer: string; mark: KidsMark }>
}

/** Points out of 100: every part that was asked counts the same, however many tasks it has */
export function kidsScore(marks: Array<{ part: KidsPart; mark: number }>) {
  const parts: Partial<Record<KidsPart, number>> = {}
  for (const { key } of KIDS_PARTS) {
    const own = marks.filter((m) => m.part === key)
    if (own.length) parts[key] = Math.round((own.reduce((n, m) => n + m.mark, 0) / own.length) * 100)
  }
  const list = Object.values(parts)
  return { parts, score: list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : 0 }
}

/** The group and the step a student most likely starts with, from the card */
export function presetFor(s: { isKid: boolean; kidAge: string; schoolGrade: number | null }): { group: KidsGroup; step: number } | null {
  if (s.schoolGrade) return { group: "school", step: s.schoolGrade }
  if (!s.isKid) return null
  return { group: s.kidAge === "teen" ? "age9" : "age6", step: 1 }
}
