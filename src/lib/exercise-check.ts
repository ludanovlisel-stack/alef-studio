// Pure answer checking, shared by the server action and client-only practice tasks
import type { ExerciseType, ExerciseContent, ExerciseCorrectAnswer } from "@/types/exercise"
import { compareSpoken, SPOKEN_PASS } from "@/lib/speech-check"

/**
 * A typed answer reduced to what matters: students type Hebrew without vowel points,
 * skip the final period and may write «е» for «ё». Vowel exercises keep the points (they are the answer).
 */
export function normAnswer(s: string | null | undefined, keepNikud = false): string {
  let t = (s ?? "").normalize("NFC").replace(/[֑-ֽ֯́]/g, "") // cantillation, meteg, stress marks
  if (!keepNikud) t = t.replace(/[ְ-ׇ]/g, (c) => (c === "־" ? " " : ""))
  return t
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[.,!?;:"'«»„“”״׳()\[\]\-–—־…]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

/** Same answer once both sides are normalised */
export function sameAnswer(given: string | null | undefined, expected: string | null | undefined, keepNikud = false) {
  const e = normAnswer(expected, keepNikud)
  return e !== "" && normAnswer(given, keepNikud) === e
}

/** pending: a written answer waits for the teacher — it is neither right nor wrong yet and is not counted */
export interface CheckResult { isCorrect: boolean; score: number; pending?: boolean }

/** Share of hits in percent; nothing to check counts as not done (never NaN, never «all right») */
function share(hits: number, of: number) {
  return of > 0 ? Math.round((hits / of) * 100) : 0
}

export function checkAnswer(
  type: ExerciseType,
  content: ExerciseContent,
  correctAnswer: ExerciseCorrectAnswer,
  userAnswer: unknown
): CheckResult {
  try {
    switch (type) {
      case "SINGLE_CHOICE": {
        const ca = correctAnswer as { answer: string }
        const ua = userAnswer as { answer: string }
        const expected = ca?.answer?.trim()
        const correct = !!expected && ua?.answer?.trim() === expected
        return { isCorrect: correct, score: correct ? 100 : 0 }
      }

      case "MULTIPLE_CHOICE": {
        const ca = correctAnswer as { answers: string[] }
        const ua = userAnswer as { answers: string[] }
        const correct = new Set(ca.answers)
        const given = new Set(ua?.answers ?? [])
        const hits = [...correct].filter((x) => given.has(x)).length
        return { isCorrect: correct.size > 0 && hits === correct.size && given.size === correct.size, score: share(hits, correct.size) }
      }

      case "FILL_BLANK": {
        const ca = correctAnswer as { answers: string[] }
        const ua = userAnswer as { answers: string[] }
        const given = ua?.answers ?? []
        // Said aloud: a line counts when the recogniser heard enough of its words; the score is the share heard
        if ((content as { spoken?: boolean } | null)?.spoken) {
          const scores = ca.answers.map((ans, i) => compareSpoken(ans, given[i] ?? "").score)
          const passed = scores.filter((sc) => sc >= SPOKEN_PASS).length
          const score = scores.length ? Math.round(scores.reduce((x, y) => x + y, 0) / scores.length) : 0
          return { isCorrect: scores.length > 0 && passed === scores.length, score }
        }
        let hits = 0
        ca.answers.forEach((ans, i) => {
          if (sameAnswer(given[i], ans)) hits++
        })
        return { isCorrect: ca.answers.length > 0 && hits === ca.answers.length, score: share(hits, ca.answers.length) }
      }

      case "MATCHING": {
        const ca = correctAnswer as { pairs: Array<{ left: string; right: string }> }
        const ua = userAnswer as { pairs: Array<{ left: string; right: string }> }
        const givenMap = new Map((ua?.pairs ?? []).map((p) => [p.left, p.right]))
        let hits = 0
        ca.pairs.forEach((p) => {
          if (givenMap.get(p.left) === p.right) hits++
        })
        return { isCorrect: ca.pairs.length > 0 && hits === ca.pairs.length, score: share(hits, ca.pairs.length) }
      }

      case "DRAG_ORDER": {
        // Every item must stand in its place; the score is the share of items in the right place
        const ca = correctAnswer as { order: string[] }
        const ua = userAnswer as { order?: string[] }
        const expected = ca?.order ?? []
        const given = ua?.order ?? []
        let hits = 0
        expected.forEach((item, i) => {
          if (given[i] === item || sameAnswer(given[i], item, true)) hits++
        })
        const correct = expected.length > 0 && hits === expected.length && given.length === expected.length
        return { isCorrect: correct, score: share(hits, expected.length) }
      }

      case "SPEAK": {
        // The answer is what the recogniser heard; the share of the phrase's words in it is the score
        const ca = correctAnswer as { phrase?: string }
        const ua = userAnswer as { heard?: string }
        const { score } = compareSpoken(ca?.phrase ?? "", ua?.heard ?? "")
        return { isCorrect: score >= SPOKEN_PASS, score }
      }

      case "SENTENCE_BUILD": {
        const ca = correctAnswer as { sentence?: string; order?: string[]; alternatives?: string[] }
        const ua = userAnswer as { sentence?: string; order?: string[] }
        const userStr = ua?.sentence ?? ua?.order?.join(" ") ?? ""
        const correctStr = ca?.sentence ?? ca?.order?.join(" ") ?? ""
        const correct = [correctStr, ...(ca.alternatives ?? [])].some((a) => sameAnswer(userStr, a, true))
        return { isCorrect: correct, score: correct ? 100 : 0 }
      }

      case "TRANSLATE":
      case "ERROR_CORRECTION":
      case "VERB_FORM":
      case "LETTER_EXERCISE":
      case "VOWEL_EXERCISE": {
        const ca = correctAnswer as { answer?: string; form?: string; correction?: string; alternatives?: string[] }
        const ua = userAnswer as { answer?: string; form?: string; correction?: string }
        const correctStr = ca.answer ?? ca.form ?? ca.correction ?? ""
        const userStr = ua?.answer ?? ua?.form ?? ua?.correction ?? ""
        // In a vowel exercise the points are the answer itself
        const keep = type === "VOWEL_EXERCISE"
        const correct = [correctStr, ...(ca.alternatives ?? [])].some((a) => sameAnswer(userStr, a, keep))
        return { isCorrect: correct, score: correct ? 100 : 0 }
      }

      case "DIALOGUE": {
        const ca = correctAnswer as { answers: string[] }
        const ua = userAnswer as { answers: string[] }
        const given = ua?.answers ?? []
        let hits = 0
        ca.answers.forEach((ans, i) => {
          if (sameAnswer(given[i], ans)) hits++
        })
        return { isCorrect: ca.answers.length > 0 && hits === ca.answers.length, score: share(hits, ca.answers.length) }
      }

      case "WRITTEN": {
        // The teacher reads it: not right or wrong automatically, no points until she checks
        const ua = userAnswer as { text?: string }
        return { isCorrect: false, score: 0, pending: !!ua?.text?.trim() }
      }

      case "LISTENING": {
        const ca = correctAnswer as { answer: string }
        const ua = userAnswer as { answer: string }
        const correct = sameAnswer(ua?.answer, ca.answer)
        return { isCorrect: correct, score: correct ? 100 : 0 }
      }

      default:
        return { isCorrect: false, score: 0 }
    }
  } catch {
    return { isCorrect: false, score: 0 }
  }
}
