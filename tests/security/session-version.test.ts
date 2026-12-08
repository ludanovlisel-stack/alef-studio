import { beforeEach, describe, expect, it, vi } from "vitest"
import type { JWT } from "next-auth/jwt"
import type { FakeDb } from "../helpers"

vi.mock("@/server/db", async () => ({ db: (await import("../helpers")).makeFakeDb() }))
// The sign-in providers are not under test here, only the session callback
vi.mock("next-auth", () => ({ CredentialsSignin: class extends Error {} }))
vi.mock("next-auth/providers/credentials", () => ({ default: (c: unknown) => c }))

import { db as realDb } from "@/server/db"
import { authConfig } from "@/auth/config"

const db = realDb as unknown as FakeDb
type JwtArgs = Parameters<NonNullable<NonNullable<typeof authConfig.callbacks>["jwt"]>>[0]
const jwt = (args: Partial<JwtArgs>) => authConfig.callbacks!.jwt!(args as JwtArgs)

const row = (sessionVersion: number, deletedAt: Date | null = null) => ({ sessionVersion, deletedAt })

describe("вход обрывается после смены пароля, закрытия доступа или удаления", () => {
  beforeEach(() => db.user.findUnique.mockReset())

  it("при входе в токен записывается текущая версия", async () => {
    db.user.findUnique.mockResolvedValue(row(3))
    const token = await jwt({ token: {} as JWT, user: { id: "u1", role: "STUDENT", locale: "ru" } as never })
    expect(token).toMatchObject({ id: "u1", sv: 3 })
  })

  it("та же версия — вход действует", async () => {
    db.user.findUnique.mockResolvedValue(row(3))
    expect(await jwt({ token: { id: "u1", sv: 3 } as JWT })).toMatchObject({ id: "u1" })
  })

  it("версия выросла (сменили пароль или закрыли доступ) — вход больше не действует", async () => {
    db.user.findUnique.mockResolvedValue(row(4))
    expect(await jwt({ token: { id: "u1", sv: 3 } as JWT })).toBeNull()
  })

  it("пользователь удалён или помечен удалённым — вход больше не действует", async () => {
    db.user.findUnique.mockResolvedValue(null)
    expect(await jwt({ token: { id: "u1", sv: 0 } as JWT })).toBeNull()
    db.user.findUnique.mockResolvedValue(row(0, new Date()))
    expect(await jwt({ token: { id: "u1", sv: 0 } as JWT })).toBeNull()
  })

  it("старые входы без версии считаются версией 0", async () => {
    db.user.findUnique.mockResolvedValue(row(0))
    expect(await jwt({ token: { id: "u1" } as JWT })).toMatchObject({ id: "u1" })
    db.user.findUnique.mockResolvedValue(row(1))
    expect(await jwt({ token: { id: "u1" } as JWT })).toBeNull()
  })
})
