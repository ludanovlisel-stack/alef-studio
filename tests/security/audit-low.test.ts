import { beforeEach, describe, expect, it, vi } from "vitest"
import bcrypt from "bcryptjs"
import type { FakeDb } from "../helpers"

vi.mock("@/server/db", async () => ({ db: (await import("../helpers")).makeFakeDb() }))
vi.mock("next-auth", () => ({ CredentialsSignin: class extends Error {}, AuthError: class AuthError extends Error {} }))
vi.mock("next-auth/providers/credentials", () => ({ default: (c: unknown) => c }))
vi.mock("@/auth", () => ({ auth: vi.fn(async () => null), signIn: vi.fn() }))
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "10.0.0.9" }) }))
vi.mock("next/server", () => ({ after: vi.fn() }))
vi.mock("next/navigation", () => ({ redirect: vi.fn() }))

import { db as realDb } from "@/server/db"
import { authConfig } from "@/auth/config"
import { MAX_FAILS_PER_EMAIL, startLoginAttempt } from "@/server/services/login-guard"
import { startPurchase } from "@/server/actions/purchase"
import { PROJECT_CHAT_ID_KEY, projectChatId } from "@/server/services/project-chat"

const db = realDb as unknown as FakeDb
type Authorize = (c: unknown, r: Request) => Promise<unknown>
const authorize = (authConfig.providers as unknown as { id?: string; authorize?: Authorize }[]).find((p) => p.authorize && !p.id)!.authorize!
const req = () => new Request("http://localhost/api/auth/callback/credentials", { headers: { "x-forwarded-for": "10.0.0.1" } })
const HASH = bcrypt.hashSync("right-password-1", 4)

beforeEach(() => {
  vi.clearAllMocks()
  delete process.env.TELEGRAM_CHAT_ID
  db.auditLog.create.mockResolvedValue({ id: "attempt-1" })
  db.auditLog.count.mockResolvedValue(1)
})

describe("вход: попытки считаются до проверки пароля (№29)", () => {
  it("попытка записывается раньше, чем проверяется пароль", async () => {
    db.user.findMany.mockResolvedValue([])
    await authorize({ email: "a@b.test", password: "x-password-1" }, req())
    expect(db.auditLog.create.mock.invocationCallOrder[0]).toBeLessThan(db.user.findMany.mock.invocationCallOrder[0])
  })

  it("одновременные попытки видят друг друга: сверх лимита — пауза, своя отметка убирается", async () => {
    db.auditLog.count.mockResolvedValue(MAX_FAILS_PER_EMAIL + 1) // 8 earlier + this one
    expect(await startLoginAttempt("a@b.test", "10.0.0.1", null)).toEqual({ blocked: true, id: "attempt-1" })
    expect(db.auditLog.delete).toHaveBeenCalledWith({ where: { id: "attempt-1" } })
  })

  it("последняя разрешённая попытка проходит", async () => {
    db.auditLog.count.mockResolvedValue(MAX_FAILS_PER_EMAIL) // 7 earlier + this one
    expect((await startLoginAttempt("a@b.test", "10.0.0.1", null)).blocked).toBe(false)
  })

  it("верный пароль — отметка о неудаче снимается", async () => {
    db.user.findMany.mockResolvedValue([{ id: "u1", email: "a@b.test", hashedPassword: HASH, role: "STUDENT" }])
    expect(await authorize({ email: "a@b.test", password: "right-password-1" }, req())).toMatchObject({ id: "u1" })
    expect(db.auditLog.delete).toHaveBeenCalledWith({ where: { id: "attempt-1" } })
  })

  it("неверный пароль — отметка остаётся", async () => {
    db.user.findMany.mockResolvedValue([{ id: "u1", email: "a@b.test", hashedPassword: HASH, role: "STUDENT" }])
    expect(await authorize({ email: "a@b.test", password: "wrong-password-1" }, req())).toBeNull()
    expect(db.auditLog.delete).not.toHaveBeenCalled()
  })
})

describe("вход: email сравнивается точно (№28)", () => {
  it("«_» в адресе не находит чужой кабинет", async () => {
    // a case-insensitive search may treat «_» as «any letter»
    db.user.findMany.mockResolvedValue([{ id: "u1", email: "anna@b.test", hashedPassword: HASH, role: "STUDENT" }])
    expect(await authorize({ email: "an_a@b.test", password: "right-password-1" }, req())).toBeNull()
  })

  it("заглавные буквы по-прежнему не мешают", async () => {
    db.user.findMany.mockResolvedValue([{ id: "u1", email: "Anna@B.test", hashedPassword: HASH, role: "STUDENT" }])
    expect(await authorize({ email: "anna@b.test", password: "right-password-1" }, req())).toMatchObject({ id: "u1" })
  })
})

describe("лимит регистраций хранится в базе (№27)", () => {
  function form() {
    const f = new FormData()
    for (const [k, v] of Object.entries({ firstName: "Тест", lastName: "Проверка", email: "qa@example.test", password: "TestOnly-12345", phone: "050 123 4567", country: "Израиль", terms: "on" })) f.set(k, v)
    return f
  }

  it("шестая попытка за час с одного адреса — отказ, кабинет не создаётся", async () => {
    db.auditLog.count.mockResolvedValue(6)
    const r = await startPurchase("single", {}, form())
    expect(r.error).toMatch(/Слишком много попыток/)
    expect(db.auditLog.create).toHaveBeenCalledWith({ data: { action: "SIGNUP_TRY", entity: "Purchase", ip: "10.0.0.9" } })
    expect(db.user.create).not.toHaveBeenCalled()
  })
})

describe("служебный чат определяется по номеру, а не по названию (№26)", () => {
  it("номер из настроек важнее всего", async () => {
    process.env.TELEGRAM_CHAT_ID = "-555"
    expect(await projectChatId()).toBe("-555")
    expect(db.telegramMessage.findFirst).not.toHaveBeenCalled()
  })

  it("запомненный чат не меняется, даже если появилась группа с тем же названием", async () => {
    db.siteSettings.findUnique.mockResolvedValue({ value: "-100" })
    expect(await projectChatId()).toBe("-100")
    expect(db.telegramMessage.findFirst).not.toHaveBeenCalled()
  })

  it("первый раз запоминается самый первый чат с этим названием", async () => {
    db.siteSettings.findUnique.mockResolvedValue(null)
    db.telegramMessage.findFirst.mockResolvedValue({ chatId: "-100" })
    expect(await projectChatId()).toBe("-100")
    expect(db.telegramMessage.findFirst).toHaveBeenCalledWith(expect.objectContaining({ orderBy: { sentAt: "asc" } }))
    expect(db.siteSettings.upsert).toHaveBeenCalledWith(expect.objectContaining({ where: { key: PROJECT_CHAT_ID_KEY }, update: {} }))
  })
})
