// The level test is built like the end-of-ulpan exam of the Ministry of Aliyah: three parts with their weights —
// language (grammar and verb forms) 40, reading comprehension 30, writing 30. A level is passed from 50 points.
// Used on the server (scoring) and in the browser (the teacher's on-screen test).

export type DiagSection = "LANGUAGE" | "READING" | "WRITING"

export const DIAG_SECTIONS: Array<{ key: DiagSection; label: string; weight: number }> = [
  { key: "LANGUAGE", label: "Язык", weight: 40 },
  { key: "READING", label: "Понимание текста", weight: 30 },
  { key: "WRITING", label: "Письмо", weight: 30 },
]

/** Points out of 100 that move the student to the next level */
export const DIAG_PASS = 50

export function sectionOf(section: string | null | undefined): DiagSection {
  return section === "READING" || section === "WRITING" ? section : "LANGUAGE"
}

/** Hebrew as typed, for comparing: no vowel points or cantillation, no punctuation, single spaces */
export function plainHebrew(s: string) {
  return s
    .normalize("NFKD")
    .replace(/[֑-ׇ]/g, (c) => (c === "־" ? " " : ""))
    .replace(/["'״׳.,!?;:()\[\]{}«»\-–—]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

/** A written answer (a verb form, a plural) against the correct one and the other accepted spellings */
export function fillIsCorrect(answer: string, correct: string, accepted: string[] = []) {
  const a = plainHebrew(answer)
  if (!a) return false
  return [correct, ...accepted].some((c) => plainHebrew(c) === a)
}

export interface SectionResult { section: DiagSection; got: number; max: number }

/**
 * The level's points out of 100: each part counts by its weight. A part with no questions, or a writing task
 * nobody graded, is left out and the other parts share its weight.
 */
export function weightedScore(parts: SectionResult[]) {
  let sum = 0
  let weights = 0
  for (const s of DIAG_SECTIONS) {
    const p = parts.filter((x) => x.section === s.key)
    const max = p.reduce((n, x) => n + x.max, 0)
    if (!max) continue
    const got = p.reduce((n, x) => n + x.got, 0)
    sum += (got / max) * s.weight
    weights += s.weight
  }
  return weights ? Math.round((sum / weights) * 100) : 0
}
