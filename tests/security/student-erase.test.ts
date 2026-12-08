import { beforeEach, describe, expect, it, vi } from "vitest"
import type { FakeDb } from "../helpers"

vi.mock("@/server/db", async () => ({ db: (await import("../helpers")).makeFakeDb() }))
vi.mock("@/auth", () => ({ auth: vi.fn() }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), unstable_cache: (f: unknown) => f }))
vi.mock("next/server", async (orig) => ({ ...(await orig<object>()), after: vi.fn() }))
vi.mock("@vercel/blob", () => ({
  del: vi.fn(async () => undefined),
  list: vi.fn(async () => ({ blobs: [{ url: "https://x/att/sp-a/orphan.jpg" }], hasMore: false })),
}))

import { auth } from "@/auth"
import { del, list } from "@vercel/blob"
import { db as realDb } from "@/server/db"
import { deleteStudent } from "@/server/actions/students"
import { deleteHomework } from "@/server/actions/homework"
import { TEACHER_A, PROFILE } from "../helpers"

const db = realDb as unknown as FakeDb
const signIn = (u: { id: string; role: string }) => vi.mocked(auth).mockResolvedValue({ user: u } as never)
const order = (m: { mock: { invocationCallOrder: number[] } }) => m.mock.invocationCallOrder[0] ?? Infinity

beforeEach(() => {
  vi.clearAllMocks()
  signIn(TEACHER_A)
  db.teacherProfile.findUnique.mockResolvedValue({ id: PROFILE.teacherA })
})

describe("удаление ученика", () => {
  beforeEach(() => {
    db.studentProfile.findFirst.mockResolvedValue({ userId: "user-student-a" })
    db.user.findUnique.mockResolvedValue({ email: "s@example.test" })
    db.attachment.findMany.mockResolvedValue([{ url: "https://x/att/sp-a/1.jpg" }, { url: "https://x/att/sp-a/orphan.jpg" }])
  })

  it("пройденные уроки и тесты удаляются раньше, чем то, к чему они привязаны", async () => {
    expect((await deleteStudent(PROFILE.studentA)).success).toBe(true)
    expect(order(db.diagnosticAnswer.deleteMany)).toBeLessThan(order(db.diagnosticAttempt.deleteMany))
    expect(order(db.diagnosticAttempt.deleteMany)).toBeLessThan(order(db.diagnosticSession.deleteMany))
    expect(order(db.exerciseAttempt.deleteMany)).toBeLessThan(order(db.lessonAttempt.deleteMany))
    expect(order(db.lessonAttempt.deleteMany)).toBeLessThan(order(db.lessonAssignment.deleteMany))
    expect(order(db.homeworkSubmission.deleteMany)).toBeLessThan(order(db.homeworkAssignment.deleteMany))
    expect(order(db.note.deleteMany)).toBeLessThan(order(db.user.delete))
    expect(order(db.studentProfile.delete)).toBeLessThan(order(db.user.delete))
    expect(db.note.deleteMany).toHaveBeenCalledWith({ where: { OR: [{ studentId: PROFILE.studentA }, { authorId: "user-student-a" }] } })
  })

  it("файлы ученика удаляются из хранилища, включая неотправленные, без повторов", async () => {
    await deleteStudent(PROFILE.studentA)
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ prefix: `att/${PROFILE.studentA}/` }))
    expect(del).toHaveBeenCalledWith(["https://x/att/sp-a/1.jpg", "https://x/att/sp-a/orphan.jpg"])
    expect(order(vi.mocked(del))).toBeGreaterThan(order(db.user.delete))
  })

  it("сбой хранилища не превращает удаление в ошибку", async () => {
    vi.mocked(del).mockRejectedValueOnce(new Error("down"))
    vi.spyOn(console, "error").mockImplementation(() => {})
    expect((await deleteStudent(PROFILE.studentA)).success).toBe(true)
  })

  it("чужого ученика удалить нельзя", async () => {
    db.studentProfile.findFirst.mockResolvedValue(null)
    expect((await deleteStudent(PROFILE.studentB)).success).toBe(false)
    expect(db.$transaction).not.toHaveBeenCalled()
    expect(del).not.toHaveBeenCalled()
  })
})

describe("удаление домашнего задания", () => {
  it("уходит вместе с ответом ученика и файлами", async () => {
    db.homeworkAssignment.findFirst.mockResolvedValue({ id: "hw" })
    db.attachment.findMany.mockResolvedValue([{ url: "https://x/att/sp-a/hw.mp3" }])
    expect((await deleteHomework("hw")).success).toBe(true)
    expect(db.homeworkSubmission.deleteMany).toHaveBeenCalledWith({ where: { homeworkId: "hw" } })
    expect(db.attachment.deleteMany).toHaveBeenCalledWith({ where: { homeworkId: "hw" } })
    expect(del).toHaveBeenCalledWith(["https://x/att/sp-a/hw.mp3"])
  })

  it("чужое задание не трогается", async () => {
    db.homeworkAssignment.findFirst.mockResolvedValue(null)
    expect((await deleteHomework("hw")).success).toBe(false)
    expect(db.homeworkAssignment.delete).not.toHaveBeenCalled()
    expect(del).not.toHaveBeenCalled()
  })
})
