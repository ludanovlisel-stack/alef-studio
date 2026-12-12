import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { PROFILE, STUDENT_A, STUDENT_B, TEACHER_A, TEACHER_B, profileOf, type FakeDb } from "../helpers"

// Two teachers, two students. Every test tries to read or change someone else's record
// and checks that the server refuses — whatever the page sends.

vi.mock("@/server/db", async () => ({ db: (await import("../helpers")).makeFakeDb() }))
vi.mock("@/auth", () => ({ auth: vi.fn(), signIn: vi.fn() }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), unstable_cache: (f: unknown) => f }))
vi.mock("@/server/services/lesson-delete", () => ({ removeLessonForever: vi.fn() }))

import { auth } from "@/auth"
import { db as realDb } from "@/server/db"
import { removeLessonForever } from "@/server/services/lesson-delete"
import { archiveLesson, completeLessonAttempt, deleteLessonForever, publishLesson, saveLesson, unassignLessonFromStudent } from "@/server/actions/lessons"
import { archiveStudent, updateStudentLevel } from "@/server/actions/students"
import { adjustStudentLevel } from "@/server/actions/diagnostic-teacher"
import { getLessonExercises, submitExerciseAttempt } from "@/server/actions/exercises"
import { getMaterials, updateMaterial } from "@/server/actions/materials"
import { canReadMaterial } from "@/server/services/student-access"
import { submitDiagnosticAnswer } from "@/server/actions/diagnostic"
import { reviewFlashcard } from "@/server/actions/flashcards"
import { GET as materialRoute } from "@/app/api/materials/[id]/route"
import { GET as exerciseRoute } from "@/app/api/exercises/[id]/route"

const db = realDb as unknown as FakeDb
const signIn = (u: { id: string; role: string } | null) =>
  vi.mocked(auth).mockResolvedValue((u ? { user: u } : null) as never)

const STUDENT_TEACHER: Record<string, string> = { [PROFILE.studentA]: PROFILE.teacherA, [PROFILE.studentB]: PROFILE.teacherB }

beforeEach(() => {
  vi.clearAllMocks()
  db.teacherProfile.findUnique.mockImplementation(async ({ where }: { where: { userId: string } }) => {
    const p = profileOf(where.userId)
    return p && where.userId.includes("teacher") ? { ...p, userId: where.userId } : null
  })
  db.studentProfile.findUnique.mockImplementation(async ({ where }: { where: { userId?: string; id?: string; teacherId?: string } }) => {
    if (where.userId) return where.userId.includes("student") ? profileOf(where.userId) : null
    if (where.id && STUDENT_TEACHER[where.id] && (!where.teacherId || where.teacherId === STUDENT_TEACHER[where.id])) return { id: where.id }
    return null
  })
  db.studentProfile.updateMany.mockImplementation(async ({ where }: { where: { id: string; teacherId: string } }) =>
    ({ count: STUDENT_TEACHER[where.id] === where.teacherId ? 1 : 0 }))
})

describe("уроки: чужой урок не меняется", () => {
  const owned = ({ where }: { where: { id: string; authorId: string } }) => where.id === "lesson-a" && where.authorId === TEACHER_A.id

  beforeEach(() => {
    db.lesson.updateMany.mockImplementation(async (a: never) => ({ count: owned(a) ? 1 : 0 }))
    db.lesson.count.mockImplementation(async (a: never) => (owned(a) ? 1 : 0))
    db.lesson.findUnique.mockResolvedValue({ authorId: TEACHER_A.id })
  })

  it("публикация и архивирование чужого урока отклоняются", async () => {
    signIn(TEACHER_B)
    expect((await publishLesson("lesson-a")).success).toBe(false)
    expect((await archiveLesson("lesson-a")).success).toBe(false)
    signIn(TEACHER_A)
    expect((await publishLesson("lesson-a")).success).toBe(true)
  })

  it("сохранение чужого урока ничего не записывает", async () => {
    signIn(TEACHER_B)
    const res = await saveLesson({ lessonId: "lesson-a", titleRu: "x", level: "ALEF", durationMinutes: 45, tags: [], content: {} })
    expect(res.success).toBe(false)
    expect(db.lesson.update).not.toHaveBeenCalled()
  })

  it("чужой урок нельзя удалить навсегда", async () => {
    signIn(TEACHER_B)
    expect((await deleteLessonForever("lesson-a")).success).toBe(false)
    expect(removeLessonForever).not.toHaveBeenCalled()
  })

  it("ученик не может вызывать действия преподавателя", async () => {
    signIn(STUDENT_A)
    expect((await publishLesson("lesson-a")).success).toBe(false)
    expect(db.lesson.updateMany).not.toHaveBeenCalled()
  })

  // Since 11.12.2026 a lesson the student has opened is not deleted but hidden (SKIPPED), so their answers stay;
  // both steps must still reach only this teacher's students
  it("снятие урока ограничено учениками этого преподавателя", async () => {
    signIn(TEACHER_A)
    await unassignLessonFromStudent(PROFILE.studentB, "lesson-a")
    const own = { lessonId: "lesson-a", studentId: PROFILE.studentB, student: { teacherId: PROFILE.teacherA } }
    expect(db.lessonAssignment.updateMany).toHaveBeenCalledWith({
      where: { ...own, attempts: { some: {} } },
      data: { status: "SKIPPED" },
    })
    expect(db.lessonAssignment.deleteMany).toHaveBeenCalledWith({ where: { ...own, attempts: { none: {} } } })
  })

  it("открытый учеником урок не удаляется: удаление только без попыток", async () => {
    signIn(TEACHER_A)
    await unassignLessonFromStudent(PROFILE.studentB, "lesson-a")
    for (const [arg] of db.lessonAssignment.deleteMany.mock.calls as Array<[{ where: { attempts?: unknown } }]>) {
      expect(arg.where.attempts).toEqual({ none: {} })
    }
  })

  it("ученик не может снять урок", async () => {
    signIn(STUDENT_A)
    expect((await unassignLessonFromStudent(PROFILE.studentB, "lesson-a")).success).toBe(false)
    expect(db.lessonAssignment.deleteMany).not.toHaveBeenCalled()
    expect(db.lessonAssignment.updateMany).not.toHaveBeenCalled()
  })
})

describe("результат урока считает сервер", () => {
  beforeEach(() => {
    db.lessonAttempt.findFirst.mockImplementation(async ({ where }: { where: { id: string; assignment: { student: { userId: string } } } }) =>
      where.id === "att-a" && where.assignment.student.userId === STUDENT_A.id ? { id: "att-a", assignmentId: "as-a", completedAt: null } : null)
    db.exerciseAttempt.findMany.mockResolvedValue([
      { exerciseId: "e1", isCorrect: false, exercise: { type: "SINGLE_CHOICE" } },
      { exerciseId: "e2", isCorrect: true, exercise: { type: "SINGLE_CHOICE" } },
      { exerciseId: "e3", isCorrect: false, exercise: { type: "WRITTEN" } },
    ])
  })

  it("чужая попытка не завершается", async () => {
    signIn(STUDENT_B)
    expect((await completeLessonAttempt("att-a")).success).toBe(false)
    expect(db.lessonAttempt.updateMany).not.toHaveBeenCalled()
  })

  it("оценку считает сервер по сохранённым ответам: 1 из 2 = 50%, письменное не считается", async () => {
    signIn(STUDENT_A)
    expect((await completeLessonAttempt("att-a")).success).toBe(true)
    expect(db.lessonAttempt.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ score: 50 }) }))
  })

  it("завершённая попытка не перезаписывается", async () => {
    db.lessonAttempt.findFirst.mockResolvedValue({ id: "att-a", assignmentId: "as-a", completedAt: new Date() })
    signIn(STUDENT_A)
    expect((await completeLessonAttempt("att-a")).success).toBe(true)
    expect(db.lessonAttempt.updateMany).not.toHaveBeenCalled()
  })
})

describe("упражнения", () => {
  const exB = { id: "ex-b", lessonId: "lesson-b", isActive: true, type: "SINGLE_CHOICE", content: {}, correctAnswer: { answer: "x" }, explanation: null }

  it("ответ на упражнение не назначенного урока отклоняется", async () => {
    signIn(STUDENT_A)
    db.exercise.findUnique.mockResolvedValue(exB)
    const res = await submitExerciseAttempt({ exerciseId: "ex-b", answer: { answer: "x" } })
    expect(res.success).toBe(false)
    expect(db.exerciseAttempt.create).not.toHaveBeenCalled()
  })

  it("чужая попытка урока не привязывается к ответу", async () => {
    signIn(STUDENT_A)
    db.exercise.findUnique.mockResolvedValue({ ...exB, lessonId: "lesson-a" })
    db.lessonAssignment.count.mockResolvedValue(1)
    db.lessonAttempt.findFirst.mockImplementation(async ({ where }: { where: { id: string; assignment: { studentId: string } } }) =>
      where.assignment.studentId === PROFILE.studentA && where.id === "att-a" ? { id: "att-a" } : null)
    await submitExerciseAttempt({ exerciseId: "ex-b", answer: { answer: "x" }, lessonAttemptId: "att-b" })
    expect(db.exerciseAttempt.create).toHaveBeenCalledWith({ data: expect.objectContaining({ lessonAttemptId: null, studentId: PROFILE.studentA }) })
  })

  it("ключи ответов урока получает только автор урока", async () => {
    signIn(STUDENT_A)
    expect(await getLessonExercises("lesson-a")).toEqual([])
    expect(db.exercise.findMany).not.toHaveBeenCalled()
    signIn(TEACHER_A)
    await getLessonExercises("lesson-a")
    expect(db.exercise.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ lesson: { authorId: TEACHER_A.id } }) }))
  })

  it("упражнение с ответом по ссылке /api/exercises/[id] ученику закрыто", async () => {
    signIn(STUDENT_A)
    const res = await exerciseRoute(new Request("http://localhost/api/exercises/ex-b"), { params: Promise.resolve({ id: "ex-b" }) })
    expect(res.status).toBe(403)
    expect(db.exercise.findUnique).not.toHaveBeenCalled()
  })
})

describe("ученики и уровни", () => {
  it("преподаватель не меняет уровень и не архивирует чужого ученика", async () => {
    signIn(TEACHER_A)
    expect((await updateStudentLevel(PROFILE.studentB, "BET")).success).toBe(false)
    expect((await archiveStudent(PROFILE.studentB)).success).toBe(false)
    expect((await updateStudentLevel(PROFILE.studentA, "BET")).success).toBe(true)
  })

  it("несуществующий уровень отклоняется", async () => {
    signIn(TEACHER_A)
    expect((await updateStudentLevel(PROFILE.studentA, "SUPER")).success).toBe(false)
    expect(db.studentProfile.updateMany).not.toHaveBeenCalled()
  })

  it("корректировка уровня по диагностике: только свой ученик", async () => {
    signIn(TEACHER_A)
    db.diagnosticSession.findUnique.mockResolvedValue({ id: "ds" })
    expect((await adjustStudentLevel({ diagSessionId: "ds", studentId: PROFILE.studentB, adjustedLevel: "BET" })).success).toBe(false)
    expect(db.$transaction).not.toHaveBeenCalled()
    expect((await adjustStudentLevel({ diagSessionId: "ds", studentId: PROFILE.studentA, adjustedLevel: "BET" })).success).toBe(true)
    expect((await adjustStudentLevel({ diagSessionId: "ds", studentId: PROFILE.studentA, adjustedLevel: "YAEL" })).success).toBe(false)
  })
})

describe("материалы", () => {
  const library = [
    { id: "mat-public", isPublic: true, assigned: [] as string[], uploadedBy: TEACHER_A.id },
    { id: "mat-private", isPublic: false, assigned: [] as string[], uploadedBy: TEACHER_A.id },
    { id: "mat-for-a", isPublic: false, assigned: [PROFILE.studentA], uploadedBy: TEACHER_A.id },
  ]
  beforeEach(() => {
    db.material.count.mockImplementation(async ({ where }: { where: { id: string; OR?: [unknown, { assignments: { some: { studentId: string } } }] } }) => {
      const m = library.find((x) => x.id === where.id)
      if (!m) return 0
      if (!where.OR) return 1
      return m.isPublic || m.assigned.includes(where.OR[1].assignments.some.studentId) ? 1 : 0
    })
    db.material.findFirst.mockImplementation(async ({ where }: { where: { id: string } }) => library.find((x) => x.id === where.id) ?? null)
  })

  it("ученик видит общий и выданный ему материал, но не закрытый и не чужой", async () => {
    expect(await canReadMaterial(STUDENT_A, "mat-public")).toBe(true)
    expect(await canReadMaterial(STUDENT_A, "mat-for-a")).toBe(true)
    expect(await canReadMaterial(STUDENT_A, "mat-private")).toBe(false)
    expect(await canReadMaterial(STUDENT_B, "mat-for-a")).toBe(false)
  })

  it("API материала: чужой ученик получает 404", async () => {
    signIn(STUDENT_B)
    const res = await materialRoute(new NextRequest("http://localhost/api/materials/mat-for-a"), { params: Promise.resolve({ id: "mat-for-a" }) })
    expect(res.status).toBe(404)
  })

  it("вся библиотека (с текстом файлов) ученику недоступна", async () => {
    signIn(STUDENT_A)
    await expect(getMaterials()).rejects.toThrow()
    expect(db.material.findMany).not.toHaveBeenCalled()
  })

  it("демо-кабинет не меняет материалы, которые видят настоящие ученики", async () => {
    const demo = { id: "user-demo", role: "TEACHER" }
    signIn(demo)
    db.teacherProfile.findUnique.mockResolvedValue({ id: "tp-demo", isDemo: true })
    await expect(updateMaterial({ id: "mat-public", title: "x" })).rejects.toThrow(/демо/i)
    expect(db.material.update).not.toHaveBeenCalled()
  })
})

describe("диагностика", () => {
  beforeEach(() => {
    db.diagnosticAttempt.findFirst.mockImplementation(async ({ where }: { where: { id: string; session: { studentId: string } } }) =>
      where.id === "dat-a" && where.session.studentId === PROFILE.studentA ? { id: "dat-a", level: "ALEF", answers: [{ questionId: "q-done" }] } : null)
  })

  it("ответ в чужую попытку отклоняется", async () => {
    signIn(STUDENT_B)
    const res = await submitDiagnosticAnswer("ds-a", "dat-a", "q1", "x")
    expect(res.success).toBe(false)
    expect(db.diagnosticAnswer.create).not.toHaveBeenCalled()
  })

  it("повторный ответ на тот же вопрос отклоняется", async () => {
    signIn(STUDENT_A)
    const res = await submitDiagnosticAnswer("ds-a", "dat-a", "q-done", "x")
    expect(res.success).toBe(false)
    expect(db.diagnosticAnswer.create).not.toHaveBeenCalled()
  })

  it("вопрос другого уровня не принимается", async () => {
    signIn(STUDENT_A)
    db.diagnosticQuestion.findUnique.mockResolvedValue({ id: "q-bet", level: "BET", type: "SINGLE_CHOICE", correctAnswer: "x" })
    const res = await submitDiagnosticAnswer("ds-a", "dat-a", "q-bet", "x")
    expect(res.success).toBe(false)
    expect(db.diagnosticAnswer.create).not.toHaveBeenCalled()
  })
})

describe("карточки", () => {
  it("оценка вне 0–3 отклоняется", async () => {
    signIn(STUDENT_A)
    for (const q of [-1, 4, 99, 1.5, Number.NaN]) {
      expect((await reviewFlashcard("card", q)).success).toBe(false)
    }
    expect(db.flashcardProgress.upsert).not.toHaveBeenCalled()
  })

  it("обычная оценка сохраняется в прогресс самого ученика", async () => {
    signIn(STUDENT_A)
    db.flashcard.count.mockResolvedValue(1)
    expect((await reviewFlashcard("card", 2)).success).toBe(true)
    expect(db.flashcardProgress.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { studentId_flashcardId: { studentId: PROFILE.studentA, flashcardId: "card" } },
    }))
  })
})
