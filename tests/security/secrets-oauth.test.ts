import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { TEACHER_A, type FakeDb } from "../helpers"

vi.mock("@/server/db", async () => ({ db: (await import("../helpers")).makeFakeDb() }))
vi.mock("@/auth", () => ({ auth: vi.fn() }))

import { auth } from "@/auth"
import { db as realDb } from "@/server/db"
import { appSecret } from "@/lib/app-secret"
import { signImpersonationToken, verifyImpersonationToken, verifyTesterSwitchToken } from "@/lib/impersonation"
import { checkInternalToken, internalToken } from "@/lib/internal-token"
import { OAUTH_STATE_COOKIE, checkOAuthState, newOAuthState } from "@/lib/oauth-state"
import { openToken, sealToken } from "@/lib/token-crypto"
import { GET as driveCallback } from "@/app/api/drive/callback/route"
import { loginBlocked, MAX_FAILS_PER_EMAIL, MAX_FAILS_PER_IP, emailKey } from "@/server/services/login-guard"
import { SignJWT } from "jose"

const db = realDb as unknown as FakeDb
const SECRET = process.env.NEXTAUTH_SECRET!

afterEach(() => {
  process.env.NEXTAUTH_SECRET = SECRET
  vi.unstubAllGlobals()
})

describe("секрет приложения обязателен", () => {
  it("без секрета подпись невозможна, проверка ничего не пропускает", async () => {
    const token = await signImpersonationToken("student-1")
    delete process.env.NEXTAUTH_SECRET
    expect(() => appSecret()).toThrow()
    await expect(signImpersonationToken("student-1")).rejects.toThrow()
    expect(await verifyImpersonationToken(token)).toBeNull()
    expect(checkInternalToken("course:1", "anything")).toBe(false)
  })

  it("пустой секрет из пробелов не принимается", () => {
    process.env.NEXTAUTH_SECRET = "   "
    expect(() => appSecret()).toThrow()
  })

  it("токен, подписанный старым резервным значением, не работает", async () => {
    const forged = await new SignJWT({ type: "impersonate" }).setProtectedHeader({ alg: "HS256" }).setSubject("victim")
      .setIssuedAt().setExpirationTime("15m").sign(new TextEncoder().encode("fallback-dev-secret"))
    expect(await verifyImpersonationToken(forged)).toBeNull()
  })

  it("свой токен работает, но только для своего вида входа", async () => {
    const token = await signImpersonationToken("student-1")
    expect(await verifyImpersonationToken(token)).toBe("student-1")
    expect(await verifyTesterSwitchToken(token)).toBeNull()
  })

  it("внутренний токен проверяется", () => {
    expect(checkInternalToken("course:1", internalToken("course:1"))).toBe(true)
    expect(checkInternalToken("course:1", internalToken("course:2"))).toBe(false)
    expect(checkInternalToken("course:1", null)).toBe(false)
  })

  it("внутренний токен истекает через 10 минут и не подделывается", () => {
    const t0 = 1_800_000_000_000
    const token = internalToken("course:1", t0)
    expect(checkInternalToken("course:1", token, t0 + 9 * 60_000)).toBe(true)
    expect(checkInternalToken("course:1", token, t0 + 11 * 60_000)).toBe(false)
    // the time can't be moved: the signature covers it
    const [, sig] = token.split(".")
    expect(checkInternalToken("course:1", `${t0 + 60 * 60_000}.${sig}`, t0 + 61 * 60_000)).toBe(false)
    // the old token without a time is not accepted
    expect(checkInternalToken("course:1", sig, t0)).toBe(false)
  })
})

describe("одноразовый state для входа через Google", () => {
  it("state случайный и совпадает только со своей кукой", () => {
    const a = newOAuthState("drive")
    const b = newOAuthState("drive")
    expect(a).not.toBe(b)
    expect(a).toMatch(/^drive:[0-9a-f]{64}$/)
    expect(checkOAuthState(a, a)).toBe("drive")
    expect(checkOAuthState(a, b)).toBeNull()
    expect(checkOAuthState(a, null)).toBeNull()
    expect(checkOAuthState(TEACHER_A.id, TEACHER_A.id)).toBeNull()
  })

  describe("callback", () => {
    beforeEach(() => {
      vi.clearAllMocks()
      vi.stubGlobal("fetch", vi.fn(async (url: string) => {
        if (url.includes("oauth2.googleapis.com/token")) {
          return new Response(JSON.stringify({ access_token: "ya29.secret", refresh_token: "1//refresh", expires_in: 3600, scope: "drive" }))
        }
        return new Response(JSON.stringify({ email: "x@example.com", startPageToken: "1" }))
      }))
    })
    const call = (state: string, cookie?: string) => driveCallback(new NextRequest(
      `http://localhost/api/drive/callback?code=abc&state=${encodeURIComponent(state)}`,
      { headers: cookie ? { cookie: `${OAUTH_STATE_COOKIE}=${cookie}` } : {} },
    ))

    it("старый формат (id пользователя в state) и чужая ссылка без куки отклоняются", async () => {
      vi.mocked(auth).mockResolvedValue({ user: TEACHER_A } as never)
      const res = await call(TEACHER_A.id)
      expect(res.headers.get("location")).toContain("error=access_denied")
      const res2 = await call(newOAuthState("drive"))
      expect(res2.headers.get("location")).toContain("error=access_denied")
      expect(db.driveConnection.upsert).not.toHaveBeenCalled()
    })

    it("без входа преподавателя ничего не сохраняется, даже с правильной кукой", async () => {
      vi.mocked(auth).mockResolvedValue(null as never)
      const s = newOAuthState("drive")
      const res = await call(s, s)
      expect(res.headers.get("location")).toContain("error=access_denied")
      expect(db.driveConnection.upsert).not.toHaveBeenCalled()
    })

    it("правильный state: подключение сохраняется на вошедшего преподавателя, токены зашифрованы", async () => {
      vi.mocked(auth).mockResolvedValue({ user: TEACHER_A } as never)
      const s = newOAuthState("drive")
      const res = await call(s, s)
      expect(res.headers.get("location")).toContain("connected=1")
      const arg = db.driveConnection.upsert.mock.calls[0][0] as { where: { userId: string }; create: { accessToken: string; refreshToken: string } }
      expect(arg.where.userId).toBe(TEACHER_A.id)
      expect(arg.create.accessToken).toMatch(/^enc:v1:/)
      expect(arg.create.accessToken).not.toContain("ya29")
      expect(openToken(arg.create.refreshToken)).toBe("1//refresh")
      // the one-time cookie is cleared
      expect(res.headers.get("set-cookie")).toContain(`${OAUTH_STATE_COOKIE}=;`)
    })
  })
})

describe("шифрование токенов Google", () => {
  it("туда и обратно; старые незашифрованные читаются как есть", () => {
    const sealed = sealToken("ya29.token")
    expect(sealed).toMatch(/^enc:v1:/)
    expect(sealed).not.toBe(sealToken("ya29.token"))
    expect(openToken(sealed)).toBe("ya29.token")
    expect(openToken("ya29.legacy")).toBe("ya29.legacy")
    expect(sealToken("")).toBe("")
  })

  it("подменённый шифр не расшифровывается", () => {
    const sealed = sealToken("ya29.token")
    const raw = Buffer.from(sealed.slice(7), "base64")
    raw[raw.length - 1] ^= 1
    expect(() => openToken("enc:v1:" + raw.toString("base64"))).toThrow()
  })
})

describe("защита входа от подбора пароля", () => {
  it("пороги", () => {
    expect(loginBlocked(0, 0)).toBe(false)
    expect(loginBlocked(MAX_FAILS_PER_EMAIL - 1, 0)).toBe(false)
    expect(loginBlocked(MAX_FAILS_PER_EMAIL, 0)).toBe(true)
    expect(loginBlocked(0, MAX_FAILS_PER_IP)).toBe(true)
  })

  it("email в журнале хранится только хешем и без учёта регистра", () => {
    expect(emailKey(" User@Mail.com ")).toBe(emailKey("user@mail.com"))
    expect(emailKey("user@mail.com")).not.toContain("@")
  })
})
