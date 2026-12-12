import { describe, expect, it } from "vitest"
import { checkAnswer, normAnswer, sameAnswer } from "@/lib/exercise-check"
import { lessonScore } from "@/lib/lesson-score"
import { fillIsCorrect, weightedScore } from "@/lib/diagnostic-format"

const check = (type: string, correctAnswer: unknown, answer: unknown) =>
  checkAnswer(type as never, {} as never, correctAnswer as never, answer)

describe("пустые списки в ответах не дают «верно» и NaN", () => {
  for (const [type, ca, ua] of [
    ["MULTIPLE_CHOICE", { answers: [] }, { answers: [] }],
    ["FILL_BLANK", { answers: [] }, { answers: [] }],
    ["MATCHING", { pairs: [] }, { pairs: [] }],
    ["DIALOGUE", { answers: [] }, { answers: [] }],
  ] as const) {
    it(type, () => {
      const r = check(type, ca, ua)
      expect(r.isCorrect).toBe(false)
      expect(Number.isFinite(r.score)).toBe(true)
    })
  }

  it("выбор одного варианта без ключа не засчитывается", () => {
    expect(check("SINGLE_CHOICE", {}, {}).isCorrect).toBe(false)
    expect(check("SINGLE_CHOICE", { answer: "א" }, { answer: "א" }).isCorrect).toBe(true)
  })

  it("частичный ответ — частичный балл", () => {
    expect(check("FILL_BLANK", { answers: ["שלום", "תודה"] }, { answers: ["שלום", "x"] })).toEqual({ isCorrect: false, score: 50 })
  })
})

describe("письменный ответ ждёт преподавателя", () => {
  it("не «верно» и без баллов", () => {
    expect(check("WRITTEN", { sample: "..." }, { text: "אני לומד עברית" })).toEqual({ isCorrect: false, score: 0, pending: true })
  })
  it("пустой текст — не на проверке", () => {
    expect(check("WRITTEN", {}, { text: "  " }).pending).toBe(false)
  })
})

describe("нормализация иврита", () => {
  it("огласовки и пунктуация не мешают", () => {
    expect(sameAnswer("שָׁלוֹם!", "שלום")).toBe(true)
    expect(sameAnswer("  בית  ספר ", "בית ספר")).toBe(true)
  })
  it("макаф и дефис = пробел", () => {
    expect(sameAnswer("בית־ספר", "בית ספר")).toBe(true)
    expect(sameAnswer("бейт-сефер", "бейт сефер")).toBe(true)
  })
  it("конечная буква имеет значение", () => {
    expect(sameAnswer("שלומ", "שלום")).toBe(false)
  })
  it("другая буква — неверно", () => {
    expect(sameAnswer("כתב", "קתב")).toBe(false)
  })
  it("в упражнении на огласовки огласовки и есть ответ", () => {
    expect(check("VOWEL_EXERCISE", { answer: "בַּ" }, { answer: "בּ" }).isCorrect).toBe(false)
    expect(check("VOWEL_EXERCISE", { answer: "בַּ" }, { answer: "בַּ" }).isCorrect).toBe(true)
  })
  it("допустимые варианты принимаются", () => {
    expect(check("TRANSLATE", { answer: "הספר", alternatives: ["ספר"] }, { answer: "ספר" }).isCorrect).toBe(true)
  })
  it("ё = е, регистр не важен", () => {
    expect(normAnswer("Всё")).toBe("все")
  })
})

describe("итог урока", () => {
  it("считается первый ответ на упражнение, письменные не входят", () => {
    expect(lessonScore([
      { exerciseId: "a", isCorrect: true },
      { exerciseId: "a", isCorrect: false },
      { exerciseId: "b", isCorrect: false },
      { exerciseId: "c", isCorrect: false, written: true },
    ])).toBe(50)
  })
  it("повторный ответ после неверного не превращает урок в 100 % (аудит B-02)", () => {
    expect(lessonScore([
      { exerciseId: "a", isCorrect: false },
      { exerciseId: "a", isCorrect: true },
    ])).toBe(0)
  })
  it("нет ответов — нет оценки", () => {
    expect(lessonScore([])).toBeNull()
    expect(lessonScore([{ exerciseId: "c", isCorrect: false, written: true }])).toBeNull()
  })
})

describe("диагностика: оценка по образцу экзамена", () => {
  it("вставка слова: огласовки не важны, ו важна", () => {
    expect(fillIsCorrect("שָׁלוֹם", "שלום")).toBe(true)
    expect(fillIsCorrect("שלם", "שלום")).toBe(false)
    expect(fillIsCorrect("ספרים", "ספר", ["ספרים"])).toBe(true)
  })
  it("веса частей 40/30/30, порог 50", () => {
    expect(weightedScore([
      { section: "LANGUAGE", got: 1, max: 1 },
      { section: "READING", got: 0, max: 1 },
      { section: "WRITING", got: 0.5, max: 1 },
    ])).toBe(55)
  })
})
