import { beforeEach, describe, expect, it, vi } from "vitest"
import type { FakeDb } from "../helpers"

vi.mock("@/server/db", async () => ({ db: (await import("../helpers")).makeFakeDb() }))
vi.mock("@/auth", () => ({ auth: vi.fn(async () => null), signIn: vi.fn() }))
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "10.0.0.1" }) }))
vi.mock("next/server", () => ({ after: vi.fn() }))
vi.mock("next/navigation", () => ({ redirect: vi.fn() }))
vi.mock("next-auth", () => ({ AuthError: class AuthError extends Error {} }))

import { db as realDb } from "@/server/db"
import { startPurchase } from "@/server/actions/purchase"

const db = realDb as unknown as FakeDb

beforeEach(() => vi.clearAllMocks())

function form(phone: string, country = "Израиль") {
  const f = new FormData()
  f.set("firstName", "Тест")
  f.set("lastName", "Проверка")
  f.set("email", "qa@example.com")
  f.set("password", "TestOnly-12345")
  f.set("phone", phone)
  f.set("country", country)
  f.set("terms", "on")
  return f
}

describe("оплата: телефон и страна обязательны (требование Grow)", () => {
  it("без телефона — ошибка, кабинет не создаётся", async () => {
    const r = await startPurchase("single", {}, form(""))
    expect(r.error).toBe("Укажите телефон полностью")
    expect(db.user.create).not.toHaveBeenCalled()
  })

  it("слишком короткий телефон — ошибка", async () => {
    expect((await startPurchase("single", {}, form("123"))).error).toBe("Укажите телефон полностью")
  })

  it("без страны — ошибка", async () => {
    expect((await startPurchase("single", {}, form("050 123 4567", ""))).error).toBe("Выберите страну")
    expect(db.user.create).not.toHaveBeenCalled()
  })
})
