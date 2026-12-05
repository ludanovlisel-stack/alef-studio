import { beforeEach, describe, expect, it, vi } from "vitest"
import { STUDENT_A, TEACHER_A, type FakeDb } from "../helpers"

vi.mock("@/server/db", async () => ({ db: (await import("../helpers")).makeFakeDb() }))
vi.mock("@/auth", () => ({ auth: vi.fn(), signIn: vi.fn() }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))

import { auth } from "@/auth"
import { db as realDb } from "@/server/db"
import { PASSWORD_MIN } from "@/lib/password"
import { changeOwnPassword, resetStudentPassword } from "@/server/actions/students"

const db = realDb as unknown as FakeDb

beforeEach(() => vi.clearAllMocks())

describe("новый пароль — не короче 8 символов", () => {
  it("минимум 8", () => expect(PASSWORD_MIN).toBe(8))

  it("преподаватель не может задать ученику пароль из 7 символов", async () => {
    vi.mocked(auth).mockResolvedValue({ user: TEACHER_A } as never)
    expect((await resetStudentPassword("sp-a", "1234567")).success).toBe(false)
    expect(db.user.update).not.toHaveBeenCalled()
  })

  it("ученик не может сменить пароль на 7 символов", async () => {
    vi.mocked(auth).mockResolvedValue({ user: STUDENT_A } as never)
    expect((await changeOwnPassword("old-password", "1234567")).success).toBe(false)
    expect(db.user.update).not.toHaveBeenCalled()
  })
})
