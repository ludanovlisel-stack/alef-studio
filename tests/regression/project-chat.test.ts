import { beforeEach, describe, expect, it, vi } from "vitest"
import type { FakeDb } from "../helpers"

vi.mock("@/server/db", async () => ({ db: (await import("../helpers")).makeFakeDb() }))
const telegramApi = vi.fn()
vi.mock("@/lib/telegram", () => ({ getBotToken: () => "test-token", telegramApi: (...a: unknown[]) => telegramApi(...a) }))

import { db as realDb } from "@/server/db"
import { PROJECT_CHAT_OUTBOX_KEY, readOutbox, sendProjectChatOutbox } from "@/server/services/project-chat"

const db = realDb as unknown as FakeDb

beforeEach(() => {
  vi.clearAllMocks()
  db.telegramMessage.findFirst.mockResolvedValue({ chatId: "-100" })
})

describe("сообщения об исправлениях в чат проекта", () => {
  it("пустая или испорченная очередь — ничего не отправляется", async () => {
    expect(readOutbox(null)).toEqual([])
    expect(readOutbox({ notes: [{ id: 1, text: "x" }, { id: "a", text: "  " }] })).toEqual([])
    db.siteSettings.findUnique.mockResolvedValue(null)
    expect(await sendProjectChatOutbox()).toBe(0)
    expect(telegramApi).not.toHaveBeenCalled()
  })

  it("отправляет по очереди и убирает отправленное, а добавленное во время отправки оставляет", async () => {
    const a = { id: "a", text: "Исправлено: заголовок" }
    const b = { id: "b", text: "Исправлено: main" }
    const c = { id: "c", text: "Новое" }
    const outbox = [{ value: { notes: [a, b] } }, { value: { notes: [a, b, c] } }]
    db.siteSettings.findUnique.mockImplementation(async ({ where }: { where: { key: string } }) => (where.key === PROJECT_CHAT_OUTBOX_KEY ? outbox.shift() : null))
    expect(await sendProjectChatOutbox()).toBe(2)
    expect(telegramApi).toHaveBeenCalledTimes(2)
    expect(telegramApi.mock.calls[0][1]).toBe("sendMessage")
    expect(telegramApi.mock.calls[0][2]).toMatchObject({ chat_id: "-100", text: a.text })
    expect(db.siteSettings.update).toHaveBeenCalledWith({ where: { key: PROJECT_CHAT_OUTBOX_KEY }, data: { value: { notes: [c] } } })
  })

  it("при ошибке Telegram неотправленное остаётся в очереди", async () => {
    const a = { id: "a", text: "1" }
    const b = { id: "b", text: "2" }
    db.siteSettings.findUnique.mockResolvedValue({ value: { notes: [a, b] } })
    telegramApi.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error("429"))
    expect(await sendProjectChatOutbox()).toBe(1)
    expect(db.siteSettings.update).toHaveBeenCalledWith({ where: { key: PROJECT_CHAT_OUTBOX_KEY }, data: { value: { notes: [b] } } })
  })
})
