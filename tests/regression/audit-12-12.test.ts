import { beforeEach, describe, expect, it, vi } from "vitest"
import { PROFILE, STUDENT_A, type FakeDb } from "../helpers"

// Fixes from the audit of 12.12.2026, step 1: B-01 queue of lessons, B-02 first answer counts,
// B-03 the page carries no answer key

vi.mock("@/server/db", async () => ({ db: (await import("../helpers")).makeFakeDb() }))
vi.mock("@/auth", () => ({ auth: vi.fn(), signIn: vi.fn() }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), unstable_cache: (f: unknown) => f }))
vi.mock("@/lib/google-calendar", () => ({ eventStudent: vi.fn(), listGoogleEvents: vi.fn(async () => []) }))

import { auth } from "@/auth"
import { db as realDb } from "@/server/db"
import { studentLessonAccess } from "@/server/services/lesson-access"
import { submitExerciseAttempt } from "@/server/actions/exercises"
import { hiddenAnswerKey } from "@/lib/answer-key"

const db = realDb as unknown as FakeDb

beforeEach(() => {
  vi.clearAllMocks()
})

describe("B-01: очередь уроков — только опубликованные", () => {
  const published = { status: "PUBLISHED", deletedAt: null }
  function student(lessons: { lessonId: string; status?: string; lesson: { status: string; deletedAt: Date | null } }[]) {
    db.studentProfile.findUnique.mockResolvedValue({
      createdAt: new Date("2026-11-01"),
      teacher: { id: PROFILE.teacherA, isDemo: false, userId: "user-teacher-a" },
      enrollments: [],
      lessonAssignments: lessons.map((l) => ({ status: "PENDING", ...l })),
    })
    db.calendarEvent.findMany.mockResolvedValue([])
  }

  it("черновик в начале списка не занимает место первого урока", async () => {
    student([
      { lessonId: "draft", lesson: { status: "DRAFT", deletedAt: null } },
      { lessonId: "first", lesson: published },
      { lessonId: "second", lesson: published },
    ])
    const access = await studentLessonAccess(PROFILE.studentA)
    expect(access.order).toEqual(["first", "second"])
    expect([...access.open]).toEqual(["first"])
  })

  it("архивный и удалённый уроки не входят в программу, даже начатые", async () => {
    student([
      { lessonId: "archived", status: "IN_PROGRESS", lesson: { status: "ARCHIVED", deletedAt: null } },
      { lessonId: "deleted", lesson: { status: "PUBLISHED", deletedAt: new Date() } },
      { lessonId: "first", lesson: published },
    ])
    const access = await studentLessonAccess(PROFILE.studentA)
    expect(access.order).toEqual(["first"])
    expect(access.open.has("archived")).toBe(false)
    expect(access.open.has("deleted")).toBe(false)
  })
})

describe("B-02: в уроке считается первый ответ", () => {
  const exercise = { id: "ex-1", lessonId: "lesson-a", isActive: true, type: "SINGLE_CHOICE", content: {}, correctAnswer: { answer: "כן" }, explanation: null }

  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: STUDENT_A } as never)
    db.studentProfile.findUnique.mockResolvedValue({ id: PROFILE.studentA })
    db.exercise.findUnique.mockResolvedValue(exercise)
    db.lessonAssignment.count.mockResolvedValue(1)
    db.lessonAttempt.findFirst.mockResolvedValue({ id: "att-a" })
  })

  it("повторный ответ не сохраняется и возвращает первый результат", async () => {
    db.exerciseAttempt.findFirst.mockResolvedValue({ isCorrect: false, score: 0, answer: { answer: "לא" } })
    const res = await submitExerciseAttempt({ exerciseId: "ex-1", answer: { answer: "כן" }, lessonAttemptId: "att-a" })
    expect(res.success).toBe(true)
    expect(res.data).toMatchObject({ isCorrect: false, score: 0, answer: { answer: "לא" }, repeated: true })
    expect(db.exerciseAttempt.create).not.toHaveBeenCalled()
  })

  it("первый ответ сохраняется как раньше", async () => {
    db.exerciseAttempt.findFirst.mockResolvedValue(null)
    const res = await submitExerciseAttempt({ exerciseId: "ex-1", answer: { answer: "כן" }, lessonAttemptId: "att-a" })
    expect(res.data).toMatchObject({ isCorrect: true })
    expect(db.exerciseAttempt.create).toHaveBeenCalledWith({ data: expect.objectContaining({ lessonAttemptId: "att-a", isCorrect: true }) })
  })
})

describe("B-03: страница урока не несёт правильных ответов", () => {
  it("значения ключа пустые, форма та же", () => {
    expect(hiddenAnswerKey("SINGLE_CHOICE", { answer: "כן" })).toEqual({ answer: "" })
    expect(hiddenAnswerKey("FILL_BLANK", { answers: ["שלום", "תודה"] })).toEqual({ answers: ["", ""] })
    expect(hiddenAnswerKey("MATCHING", { pairs: [{ left: "א", right: "ב" }] })).toEqual({ pairs: [{ left: "", right: "" }] })
    expect(hiddenAnswerKey("DRAG_ORDER", { order: ["אני", "לומד"] })).toEqual({ order: ["", ""] })
  })

  it("в «Скажи вслух» фраза — это само задание, она остаётся", () => {
    expect(hiddenAnswerKey("SPEAK", { phrase: "שלום" })).toEqual({ phrase: "שלום" })
    expect(hiddenAnswerKey("DIALOGUE", { answers: ["שלום"] }, { spoken: true })).toEqual({ answers: ["שלום"] })
    expect(hiddenAnswerKey("DIALOGUE", { answers: ["שלום"] }, { lines: [] })).toEqual({ answers: [""] })
  })
})

describe("B-02/B-03: правильный ответ приходит только с засчитанным ответом", () => {
  const exercise = { id: "ex-1", lessonId: "lesson-a", isActive: true, type: "SINGLE_CHOICE", content: {}, correctAnswer: { answer: "כן" }, explanation: "потому что" }

  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: STUDENT_A } as never)
    db.studentProfile.findUnique.mockResolvedValue({ id: PROFILE.studentA })
    db.exercise.findUnique.mockResolvedValue(exercise)
    db.lessonAssignment.count.mockResolvedValue(1)
  })

  it("ответ без попытки урока попадает в открытую попытку этого урока", async () => {
    db.lessonAttempt.findFirst.mockImplementation(async ({ where }: { where: { id?: string } }) => (where.id ? null : { id: "att-open" }))
    db.exerciseAttempt.findFirst.mockResolvedValue(null)
    const res = await submitExerciseAttempt({ exerciseId: "ex-1", answer: { answer: "לא" } })
    expect(db.exerciseAttempt.create).toHaveBeenCalledWith({ data: expect.objectContaining({ lessonAttemptId: "att-open" }) })
    expect(res.data?.correctAnswer).toEqual({ answer: "כן" })
  })

  it("«предпросмотр» от ученика не открывает ключ", async () => {
    db.lessonAttempt.findFirst.mockResolvedValue(null)
    const res = await submitExerciseAttempt({ exerciseId: "ex-1", answer: { answer: "לא" }, isPreview: true })
    expect(res.data?.correctAnswer).toBeUndefined()
    expect(res.data?.explanation).toBeNull()
  })

  it("без попытки урока ключ не приходит", async () => {
    db.lessonAttempt.findFirst.mockResolvedValue(null)
    const res = await submitExerciseAttempt({ exerciseId: "ex-1", answer: { answer: "לא" } })
    expect(res.data?.correctAnswer).toBeUndefined()
  })
})
