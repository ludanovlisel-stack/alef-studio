import { beforeEach, describe, expect, it, vi } from "vitest"
import type { FakeDb } from "../helpers"
import { STUDENT_A, TEACHER_A, PROFILE } from "../helpers"

vi.mock("@/server/db", async () => ({ db: (await import("../helpers")).makeFakeDb() }))
vi.mock("@/auth", () => ({ auth: vi.fn(async () => null) }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("next/server", () => ({ after: vi.fn() }))

import { auth } from "@/auth"
import { db as realDb } from "@/server/db"
import { canCancelAt, countdownLabel, isLessonLink, joinOpen } from "@/lib/lesson-ticket"
import { submitLessonFeedback } from "@/server/actions/lesson-feedback"

const db = realDb as unknown as FakeDb
const signIn = (u: { id: string; role: string } | null) =>
  vi.mocked(auth).mockResolvedValue((u ? { user: u } : null) as never)

const MIN = 60_000
const HOUR = 60 * MIN
const START = Date.UTC(2026, 11, 10, 16, 0)
const END = START + HOUR

beforeEach(() => {
  vi.clearAllMocks()
  db.studentProfile.findUnique.mockResolvedValue({ id: PROFILE.studentA, firstName: "Аня", lastName: "Т", teacher: { userId: TEACHER_A.id } })
})

describe("карточка урока: кнопка входа за 15 минут", () => {
  it("за 16 минут кнопки нет, за 15 — есть, до конца урока — есть, после — нет", () => {
    expect(joinOpen(START, END, START - 16 * MIN)).toBe(false)
    expect(joinOpen(START, END, START - 15 * MIN)).toBe(true)
    expect(joinOpen(START, END, START + 30 * MIN)).toBe(true)
    expect(joinOpen(START, END, END + MIN)).toBe(false)
  })
})

describe("карточка урока: «Не смогу» только за 24 часа", () => {
  it("за 25 часов можно, за 23 — нельзя", () => {
    expect(canCancelAt(START, START - 25 * HOUR, 24)).toBe(true)
    expect(canCancelAt(START, START - 24 * HOUR, 24)).toBe(true)
    expect(canCancelAt(START, START - 23 * HOUR, 24)).toBe(false)
  })
})

describe("карточка урока: обратный отсчёт", () => {
  it("дни, часы и минуты", () => {
    expect(countdownLabel(START, END, START - (2 * 24 + 5) * HOUR)).toBe("через 2 д 5 ч")
    expect(countdownLabel(START, END, START - (3 * HOUR + 10 * MIN))).toBe("через 3 ч 10 мин")
    expect(countdownLabel(START, END, START - 3 * HOUR)).toBe("через 3 ч")
    expect(countdownLabel(START, END, START - 7 * MIN)).toBe("через 7 мин")
    expect(countdownLabel(START, END, START + MIN)).toBe("идёт сейчас")
  })
})

describe("постоянная ссылка на урок", () => {
  it("только https", () => {
    expect(isLessonLink("https://zoom.us/j/123")).toBe(true)
    expect(isLessonLink("https://meet.google.com/abc-defg-hij")).toBe(true)
    expect(isLessonLink("http://zoom.us/j/123")).toBe(false)
    expect(isLessonLink("javascript:alert(1)")).toBe(false)
    expect(isLessonLink("zoom.us/j/123")).toBe(false)
  })
})

describe("оценка урока", () => {
  it("преподаватель не может оставить оценку", async () => {
    signIn(TEACHER_A)
    const r = await submitLessonFeedback({ eventId: "ev1", stars: 5 })
    expect(r.success).toBe(false)
    expect(db.lessonFeedback.create).not.toHaveBeenCalled()
  })

  it("звёзд должно быть от 1 до 5", async () => {
    signIn(STUDENT_A)
    expect((await submitLessonFeedback({ eventId: "ev1", stars: 0 })).success).toBe(false)
    expect((await submitLessonFeedback({ eventId: "ev1", stars: 6 })).success).toBe(false)
    expect((await submitLessonFeedback({ eventId: "ev1", stars: 3.5 })).success).toBe(false)
    expect(db.lessonFeedback.create).not.toHaveBeenCalled()
  })

  it("чужой или будущий урок не находится — оценки нет", async () => {
    signIn(STUDENT_A)
    db.calendarEvent.findFirst.mockResolvedValue(null)
    const r = await submitLessonFeedback({ eventId: "ev-other", stars: 4 })
    expect(r).toEqual({ success: false, error: "Этот урок нельзя оценить" })
    const where = db.calendarEvent.findFirst.mock.calls[0][0].where
    expect(where.studentId).toBe(PROFILE.studentA)
    expect(where.status).toEqual({ not: "CANCELLED" })
    expect(where.endAt.lte).toBeInstanceOf(Date)
    expect(db.lessonFeedback.create).not.toHaveBeenCalled()
  })

  it("второй раз тот же урок оценить нельзя", async () => {
    signIn(STUDENT_A)
    db.calendarEvent.findFirst.mockResolvedValue({ id: "ev1", startAt: new Date(START), feedback: { id: "f1" } })
    expect(await submitLessonFeedback({ eventId: "ev1", stars: 4 })).toEqual({ success: false, error: "Вы уже оценили этот урок" })
    expect(db.lessonFeedback.create).not.toHaveBeenCalled()
  })

  it("своя оценка сохраняется с комментарием", async () => {
    signIn(STUDENT_A)
    db.calendarEvent.findFirst.mockResolvedValue({ id: "ev1", startAt: new Date(START), feedback: null })
    db.lessonFeedback.create.mockResolvedValue({ id: "f1" })
    const r = await submitLessonFeedback({ eventId: "ev1", stars: 5, comment: "  Было понятно  " })
    expect(r.success).toBe(true)
    expect(db.lessonFeedback.create).toHaveBeenCalledWith({
      data: { eventId: "ev1", studentId: PROFILE.studentA, stars: 5, comment: "Было понятно" },
    })
  })

  it("слишком длинный комментарий не принимается", async () => {
    signIn(STUDENT_A)
    expect((await submitLessonFeedback({ eventId: "ev1", stars: 5, comment: "а".repeat(501) })).success).toBe(false)
  })
})
