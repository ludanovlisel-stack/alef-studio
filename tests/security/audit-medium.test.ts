import { beforeEach, describe, expect, it, vi } from "vitest"
import type { FakeDb } from "../helpers"

vi.mock("@/server/db", async () => ({ db: (await import("../helpers")).makeFakeDb() }))
vi.mock("@/auth", () => ({ auth: vi.fn() }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), unstable_cache: (f: unknown) => f }))
vi.mock("@/server/services/diagnostic-ai", () => ({ gradeWriting: vi.fn(async () => ({ score: 80, comment: "ok" })) }))

import { auth } from "@/auth"
import { db as realDb } from "@/server/db"
import { GET as exerciseRoute } from "@/app/api/exercises/[id]/route"
import { submitDiagnosticAnswer } from "@/server/actions/diagnostic"
import { gradeWriting } from "@/server/services/diagnostic-ai"

const db = realDb as unknown as FakeDb
const signIn = (u: { id: string; role: string }) => vi.mocked(auth).mockResolvedValue({ user: u } as never)
const get = (id: string) => exerciseRoute(new Request(`http://localhost/api/exercises/${id}`), { params: Promise.resolve({ id }) })

beforeEach(() => vi.clearAllMocks())

describe("ответы к упражнениям в демо-кабинете", () => {
  beforeEach(() => {
    db.exercise.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) =>
      ({ id: where.id, lesson: where.id === "own" ? { authorId: "tester" } : where.id === "shared" ? null : { authorId: "teacher" } }))
  })

  it("тестировщица видит упражнения только своих уроков и общие задания практики", async () => {
    signIn({ id: "tester", role: "TEACHER" })
    db.teacherProfile.findUnique.mockResolvedValue({ isDemo: true })
    expect((await get("own")).status).toBe(200)
    expect((await get("shared")).status).toBe(200)
    expect((await get("teachers")).status).toBe(404)
  })

  it("преподаватель видит любые", async () => {
    signIn({ id: "teacher", role: "TEACHER" })
    db.teacherProfile.findUnique.mockResolvedValue({ isDemo: false })
    expect((await get("teachers")).status).toBe(200)
  })
})

describe("письменный ответ в тесте уровня проверяется один раз", () => {
  beforeEach(() => {
    signIn({ id: "student", role: "STUDENT" })
    db.studentProfile.findUnique.mockResolvedValue({ id: "sp" })
    db.diagnosticAttempt.findFirst.mockResolvedValue({ id: "att", level: "ALEF", answers: [] })
    db.diagnosticQuestion.findUnique.mockResolvedValue({ id: "q", level: "ALEF", type: "WRITTEN", textRu: "", textHe: "", correctAnswer: "" })
    db.marketingAiUsage.upsert.mockResolvedValue({ id: "u", requests: 1 })
  })

  it("если ответ уже занят параллельным запросом — без платной проверки", async () => {
    db.diagnosticAnswer.findFirst.mockResolvedValue({ id: "earlier" })
    const res = await submitDiagnosticAnswer("ds", "att", "q", "שלום")
    expect(res.success).toBe(false)
    expect(gradeWriting).not.toHaveBeenCalled()
    expect(db.diagnosticAnswer.create).not.toHaveBeenCalled()
  })

  it("сверх дневного лимита текст не отправляется в ChatGPT", async () => {
    db.diagnosticAnswer.findFirst.mockResolvedValue(null)
    db.diagnosticAnswer.create.mockResolvedValue({ id: "new" })
    db.marketingAiUsage.upsert.mockResolvedValue({ id: "u", requests: 11 })
    await submitDiagnosticAnswer("ds", "att", "q", "שלום")
    expect(gradeWriting).not.toHaveBeenCalled()
    expect(db.diagnosticAnswer.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ feedback: expect.stringMatching(/Лимит/) }) }))
  })
})
