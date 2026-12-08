import { beforeEach, describe, expect, it, vi } from "vitest"
import type { FakeDb } from "../helpers"

vi.mock("@/server/db", async () => ({ db: (await import("../helpers")).makeFakeDb() }))
vi.mock("@/auth", () => ({ auth: vi.fn() }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("next/headers", () => ({ cookies: vi.fn() }))
vi.mock("next/server", () => ({ after: vi.fn() }))
vi.mock("@/lib/google-calendar", () => ({ calendarAuthUrl: vi.fn(), createGoogleEvent: vi.fn(async () => null), deleteGoogleEvent: vi.fn() }))
vi.mock("@/server/services/notify", () => ({ notifyUser: vi.fn(), quote: (s: string) => s }))
const slotStart = new Date(Date.now() + 3 * 86_400_000).toISOString()
vi.mock("@/server/services/booking", async (orig) => ({
  ...(await orig<object>()),
  bookingSlots: vi.fn(async () => ({ days: [{ slots: [{ start: slotStart, end: new Date(Date.parse(slotStart) + 3_600_000).toISOString(), status: "free" }] }] })),
}))

import { auth } from "@/auth"
import { db as realDb } from "@/server/db"
import { resetStudentPassword } from "@/server/actions/students"
import { bookLesson } from "@/server/actions/booking"
import { BOOKING } from "@/server/services/booking"

const db = realDb as unknown as FakeDb
const signIn = (u: { id: string; role: string }) => vi.mocked(auth).mockResolvedValue({ user: u } as never)

beforeEach(() => vi.clearAllMocks())

describe("№8: смена пароля в карточке ученика отвязывает его Telegram", () => {
  beforeEach(() => {
    signIn({ id: "teacher", role: "TEACHER" })
    db.teacherProfile.findUnique.mockResolvedValue({ id: "tp" })
  })

  it("пароль меняется, все входы завершаются, Telegram и ссылки сброса удаляются вместе", async () => {
    db.studentProfile.findFirst.mockResolvedValue({ userId: "u-st" })
    expect((await resetStudentPassword("sp", "NewPassword-123")).success).toBe(true)
    expect(db.user.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "u-st" }, data: expect.objectContaining({ sessionVersion: { increment: 1 } }) }))
    expect(db.telegramLink.deleteMany).toHaveBeenCalledWith({ where: { userId: "u-st" } })
    expect(db.passwordReset.deleteMany).toHaveBeenCalledWith({ where: { userId: "u-st" } })
    expect(db.$transaction).toHaveBeenCalledTimes(1)
  })

  it("чужой ученик — ничего не трогается", async () => {
    db.studentProfile.findFirst.mockResolvedValue(null)
    expect((await resetStudentPassword("sp", "NewPassword-123")).success).toBe(false)
    expect(db.telegramLink.deleteMany).not.toHaveBeenCalled()
  })
})

describe("№24: не больше 4 будущих уроков на ученика", () => {
  beforeEach(() => {
    signIn({ id: "u-st", role: "STUDENT" })
    db.studentProfile.findUnique.mockResolvedValue({ id: "sp", firstName: "А", lastName: "Б", teacher: { id: "tp", userId: "teacher" } })
    db.calendarEvent.create.mockResolvedValue({ id: "ev" })
  })

  it("пятый урок не записывается, в календарь ничего не попадает", async () => {
    db.calendarEvent.count.mockResolvedValue(BOOKING.maxUpcoming)
    const r = await bookLesson(slotStart)
    expect(r.success).toBe(false)
    expect(r.error).toMatch(/не больше 4 уроков/)
    expect(db.calendarEvent.create).not.toHaveBeenCalled()
  })

  it("считаются только свои будущие запланированные уроки, под замком", async () => {
    db.calendarEvent.count.mockResolvedValue(BOOKING.maxUpcoming - 1)
    expect((await bookLesson(slotStart)).success).toBe(true)
    expect(db.$executeRaw).toHaveBeenCalled()
    const where = db.calendarEvent.count.mock.calls[0][0].where
    expect(where).toMatchObject({ studentId: "sp", status: "SCHEDULED" })
    expect(where.endAt.gt).toBeInstanceOf(Date)
    expect(db.calendarEvent.create).toHaveBeenCalled()
  })
})
