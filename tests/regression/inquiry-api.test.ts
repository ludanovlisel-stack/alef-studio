import { beforeEach, describe, expect, it, vi } from "vitest"
import type { FakeDb } from "../helpers"

// The server side of the public trial-lesson form (/api/inquiry), checked without the real database:
// required fields, formats, lengths, the bot trap, the hourly limit, repeats and the answers it gives.

vi.mock("@/server/db", async () => ({ db: (await import("../helpers")).makeFakeDb() }))
vi.mock("@/server/services/notify", () => ({ notifyTeachers: vi.fn(), inquiryMessage: vi.fn(() => ""), TRANSLATION_MESSAGE: "Заказ перевода" }))
vi.mock("next/server", () => ({
  NextResponse: { redirect: (url: URL, status: number) => ({ status, location: url.toString() }) },
  after: vi.fn(),
}))

import { db as realDb } from "@/server/db"
import { after } from "next/server"
import { POST } from "@/app/api/inquiry/route"

const db = realDb as unknown as FakeDb
type Res = { status: number; location: string }

function send(fields: Record<string, string>, ip = "10.0.0.1") {
  const body = new FormData()
  for (const [k, v] of Object.entries(fields)) body.set(k, v)
  const req = new Request("https://www.studiolexivrit.com/api/inquiry", {
    method: "POST", body, headers: { "x-forwarded-for": ip },
  })
  return POST(req as never) as unknown as Promise<Res>
}
const ok = { name: "Тест", contactMethod: "email", contact: "qa@example.com", level: "alef", goals: "Разговорный" }
const outcome = (r: Res) => new URL(r.location).search

beforeEach(() => {
  vi.clearAllMocks()
  db.inquiry.create.mockResolvedValue({ id: "inq-1" })
  db.auditLog.count.mockResolvedValue(0)
  db.auditLog.create.mockResolvedValue({})
})

describe("форма заявки: обязательные поля проверяет сервер", () => {
  it("без имени — ошибка, ничего не сохраняется", async () => {
    const r = await send({ ...ok, name: "   " })
    expect(outcome(r)).toBe("?error=validation")
    expect(db.inquiry.create).not.toHaveBeenCalled()
  })

  it("без контакта — ошибка, ничего не сохраняется", async () => {
    const r = await send({ ...ok, contact: "" })
    expect(outcome(r)).toBe("?error=validation")
    expect(db.inquiry.create).not.toHaveBeenCalled()
  })
})

describe("форма заявки: формат и длина на сервере", () => {
  it.each([
    ["email", "not-an-email"],
    ["email", "a@b"],
    ["whatsapp", "123"],
    ["phone", "1234567890123456"],
    ["telegram", "@a"],
    ["email", `${"a".repeat(115)}@x.com`],
  ])("%s «%s» отклоняется", async (method, contact) => {
    const r = await send({ ...ok, contactMethod: method, contact })
    expect(outcome(r)).toBe("?error=validation")
    expect(db.inquiry.create).not.toHaveBeenCalled()
  })

  it("правильные почта, телефон и ник Telegram принимаются", async () => {
    for (const [method, contact] of [["email", "QA@Example.com"], ["whatsapp", "+972 50 123 4567"], ["telegram", "lexivrit_qa"]]) {
      expect(outcome(await send({ ...ok, contactMethod: method, contact }))).toBe("?submitted=true")
    }
    const saved = db.inquiry.create.mock.calls.map((c) => c[0].data)
    expect(saved[0].email).toBe("qa@example.com")
    expect(saved[1].phone).toBe("+972 50 123 4567")
    expect(saved[2].phone).toBe("@lexivrit_qa")
  })

  it("длинное имя обрезается до 100, цели — до 2000 символов", async () => {
    await send({ ...ok, name: "Я".repeat(150), goals: "ц".repeat(2500) })
    const data = db.inquiry.create.mock.calls[0][0].data
    expect(data.name).toHaveLength(100)
    expect(data.goals).toHaveLength(2000)
  })

  it("неизвестный уровень не сохраняется как есть", async () => {
    await send({ ...ok, level: "<script>alert(1)</script>" })
    expect(db.inquiry.create.mock.calls[0][0].data.message ?? "").not.toContain("<script>")
  })
})

describe("форма заявки: ловушка для ботов", () => {
  it("заполненное скрытое поле — ответ как при успехе, но ничего не сохраняется и не уходит преподавателю", async () => {
    const r = await send({ ...ok, website: "http://spam.example" })
    expect(outcome(r)).toBe("?submitted=true")
    expect(db.inquiry.create).not.toHaveBeenCalled()
    expect(db.auditLog.create).not.toHaveBeenCalled()
    expect(after).not.toHaveBeenCalled()
  })
})

describe("форма заявки: лимит 5 в час с одного адреса", () => {
  it("пятая за час ещё проходит", async () => {
    db.auditLog.count.mockResolvedValue(4)
    expect(outcome(await send(ok))).toBe("?submitted=true")
  })

  it("шестая — «слишком много заявок», не сохраняется", async () => {
    db.auditLog.count.mockResolvedValue(5)
    const r = await send(ok)
    expect(outcome(r)).toBe("?error=rate")
    expect(db.inquiry.create).not.toHaveBeenCalled()
  })

  it("лимит считается по адресу отправителя за последний час", async () => {
    await send(ok, "203.0.113.7, 10.0.0.1")
    const where = db.auditLog.count.mock.calls[0][0].where
    expect(where.ip).toBe("203.0.113.7")
    expect(where.createdAt.gte.getTime()).toBeGreaterThan(Date.now() - 3_600_000 - 5_000)
    expect(db.auditLog.create).toHaveBeenCalledWith({ data: { action: "INQUIRY", entity: "Inquiry", entityId: "inq-1", ip: "203.0.113.7" } })
  })

  it("повтор одной и той же заявки отдельно не отсекается — работает только общий лимит", async () => {
    await send(ok)
    await send(ok)
    expect(db.inquiry.create).toHaveBeenCalledTimes(2)
  })
})

describe("форма заявки: ответы сервера", () => {
  it("успех — переадресация 303 на форму с меткой submitted=true, преподаватель получает уведомление", async () => {
    const r = await send(ok)
    expect(r.status).toBe(303)
    expect(r.location).toBe("https://www.studiolexivrit.com/?submitted=true#contact")
    expect(after).toHaveBeenCalledTimes(1)
  })

  it("ошибка базы — 303 с меткой error=server", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    db.inquiry.create.mockRejectedValue(new Error("db down"))
    const r = await send(ok)
    expect(r.status).toBe(303)
    expect(outcome(r)).toBe("?error=server")
  })

  it("пустой запрос без полей — ошибка, а не падение сервера", async () => {
    const r = await send({})
    expect(r.status).toBe(303)
    expect(outcome(r)).toBe("?error=validation")
  })
})

describe("форма заказа перевода (/translations)", () => {
  it("заявка помечается как перевод, уровень не пишется, ответ возвращается на /translations", async () => {
    const r = await send({ ...ok, kind: "translation", goals: "Диплом, с русского на иврит", return_to: "/translations" })
    const data = db.inquiry.create.mock.calls[0][0].data
    expect(data.message).toBe("Заказ перевода")
    expect(data.goals).toBe("Диплом, с русского на иврит")
    expect(r.location).toBe("https://www.studiolexivrit.com/translations?submitted=true#order")
  })

  it("ошибка в форме перевода возвращает на /translations", async () => {
    const r = await send({ kind: "translation", return_to: "/translations" })
    expect(r.location).toBe("https://www.studiolexivrit.com/translations?error=validation#order")
  })
})
