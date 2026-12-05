import { beforeEach, describe, expect, it, vi } from "vitest"
import { STUDENT_A, TEACHER_A, type FakeDb } from "../helpers"

vi.mock("@/server/db", async () => ({ db: (await import("../helpers")).makeFakeDb() }))
vi.mock("@/auth", () => ({ auth: vi.fn() }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("@/server/services/notify", () => ({ notifyTeachers: vi.fn(), escapeHtml: (s: string) => s }))

import { auth } from "@/auth"
import { db as realDb } from "@/server/db"
import { notifyTeachers } from "@/server/services/notify"
import {
  dailyQueue, extractCatalogVenues, nextAllowedAt, normalizeVenueUrl, robotsAllows, utmKeyFor, venueAdTemplate, venueState,
  type QueueVenue,
} from "@/lib/marketing-venues"
import { markVenuePosted, saveVenue, setVenueExcluded, updateVenueRules } from "@/server/actions/marketing"
import { runMarketingDaily } from "@/server/services/marketing-daily"

const db = realDb as unknown as FakeDb
const DAY = 86_400_000

const venue = (over: Partial<QueueVenue> = {}): QueueVenue => ({
  id: "v1", priority: 2, active: true, cost: "FREE", rulesStatus: "CONFIRMED", oneTime: false, minDaysApart: 7,
  allowedWeekdays: [], lastPostedAt: null, postponedUntil: null, ...over,
})

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(auth).mockResolvedValue({ user: TEACHER_A } as never)
  db.teacherProfile.findUnique.mockResolvedValue({ isDemo: false })
  db.siteSettings.findUnique.mockResolvedValue(null)
  db.auditLog.create.mockResolvedValue({})
})

describe("следующая разрешённая дата — только по проверенным правилам", () => {
  const now = new Date("2026-12-07T10:00:00Z") // понедельник

  it("не размещались — можно сейчас; после публикации — через N дней", () => {
    expect(nextAllowedAt(venue(), now)).toEqual(now)
    const posted = new Date("2026-12-05T10:00:00Z")
    expect(nextAllowedAt(venue({ lastPostedAt: posted }), now)).toEqual(new Date(posted.getTime() + 7 * DAY))
    expect(venueState(venue({ lastPostedAt: posted }), now)).toBe("wait")
  })

  it("правила не проверены — дату не придумываем, статус «Требуется проверка»", () => {
    const v = venue({ rulesStatus: "NEEDS_CHECK", minDaysApart: null })
    expect(nextAllowedAt(v, now)).toBeNull()
    expect(venueState(v, now)).toBe("needs_check")
  })

  it("правила подтверждены, но частоты нет — после публикации дату не считаем", () => {
    const v = venue({ minDaysApart: null, lastPostedAt: new Date("2026-12-01T10:00:00Z") })
    expect(nextAllowedAt(v, now)).toBeNull()
    expect(venueState(v, now)).toBe("unknown_freq")
  })

  it("«только по воскресеньям» — ближайшее воскресенье", () => {
    const next = nextAllowedAt(venue({ minDaysApart: null, allowedWeekdays: [0] }), now)!
    expect(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jerusalem", weekday: "short" }).format(next)).toBe("Sun")
    expect(next > now).toBe(true)
  })

  it("профиль: после размещения больше не нужен; платная и исключённая — никогда", () => {
    expect(venueState(venue({ oneTime: true, lastPostedAt: now }), now)).toBe("placed")
    expect(nextAllowedAt(venue({ cost: "PAID" }), now)).toBeNull()
    expect(venueState(venue({ active: false }), now)).toBe("excluded")
  })

  it("отложенная площадка ждёт до своей даты", () => {
    const until = new Date(now.getTime() + 3 * DAY)
    expect(nextAllowedAt(venue({ postponedUntil: until }), now)).toEqual(until)
    expect(venueState(venue({ postponedUntil: until }), now)).toBe("postponed")
  })

  it("очередь дня: сначала высокий приоритет; проверка правил — отдельным списком", () => {
    const q = dailyQueue([
      venue({ id: "low", priority: 3 }),
      venue({ id: "high", priority: 1 }),
      venue({ id: "wait", lastPostedAt: now }),
      venue({ id: "check", rulesStatus: "NEEDS_CHECK" }),
      venue({ id: "paid", cost: "PAID" }),
    ], now)
    expect(q.post.map((v) => v.id)).toEqual(["high", "low"])
    expect(q.check.map((v) => v.id)).toEqual(["check"])
  })
})

describe("ссылки, метки, дубликаты", () => {
  it("один адрес в разных написаниях — одна площадка", () => {
    expect(normalizeVenueUrl("https://telegram.me/HaifaChat/")).toBe("https://t.me/haifachat")
    expect(normalizeVenueUrl("http://www.facebook.com/groups/Haifaruss?ref=share")).toBe("https://facebook.com/groups/haifaruss")
    expect(normalizeVenueUrl("javascript:alert(1)")).toBeNull()
  })

  it("метка площадки для подсчёта заявок", () => {
    expect(utmKeyFor("https://t.me/IsraelAliya")).toBe("tg-israelaliya")
    expect(utmKeyFor("https://www.facebook.com/groups/haifaruss")).toBe("fb-haifaruss")
    expect(utmKeyFor("https://doska.orbita.co.il/education/repetitors/")).toBe("doska-orbita")
  })

  it("дубликат не добавляется, новая площадка — «Требуется проверка» без частоты", async () => {
    db.promoVenue.findMany.mockResolvedValue([{ id: "x", name: "Хайфа чат", url: "https://t.me/haifachat", active: true }])
    const dup = await saveVenue(null, { name: "Хайфа", url: "https://telegram.me/HaifaChat" })
    expect(dup.success).toBe(false)
    expect(db.promoVenue.create).not.toHaveBeenCalled()

    db.promoVenue.findMany.mockResolvedValue([])
    db.promoVenue.create.mockResolvedValue({ id: "n1" })
    await saveVenue(null, { name: "Новая", url: "https://t.me/new_chat" })
    const data = (db.promoVenue.create.mock.calls[0][0] as { data: Record<string, unknown> }).data
    expect(data.rulesStatus).toBe("NEEDS_CHECK")
    expect(data.minDaysApart).toBeNull()
    expect(data.utmKey).toBe("tg-newchat")
  })
})

describe("текст объявления — только факты студии", () => {
  const base = { language: "русский", audience: null, category: "board", linksAllowed: null, utmKey: "il4ru" }

  it("цена, пробный урок, платформа и ссылка с меткой", () => {
    const t = venueAdTemplate(base, 0)!
    expect(t).toContain("70 ₪")
    expect(t).toContain("пробный урок — бесплатно")
    expect(t).toContain("utm_source=il4ru")
  })

  it("где ссылки запрещены — без адреса", () => {
    const t = venueAdTemplate({ ...base, linksAllowed: false }, 1)!
    expect(t).not.toMatch(/https?:\/\//)
    expect(t).toContain("Studio Lex Ivrit")
  })

  it("для площадки на иврите шаблона нет — иврит пишет или проверяет преподаватель", () => {
    expect(venueAdTemplate({ ...base, language: "иврит" }, 0)).toBeNull()
  })

  it("три разных варианта", () => {
    expect(new Set([0, 1, 2].map((i) => venueAdTemplate(base, i))).size).toBe(3)
  })
})

describe("кнопки карточки", () => {
  it("ученик не может менять площадки", async () => {
    vi.mocked(auth).mockResolvedValue({ user: STUDENT_A } as never)
    expect((await setVenueExcluded("v1", true)).success).toBe(false)
    expect((await updateVenueRules("v1", { confirmed: true })).success).toBe(false)
    expect(db.promoVenue.updateMany).not.toHaveBeenCalled()
  })

  it("«Отметить как опубликованное» сообщает следующую дату по правилам", async () => {
    db.promoVenue.findUnique.mockResolvedValue({ ...venue(), lastPostedAt: null })
    const r = await markVenuePosted("v1")
    expect(r.success && r.data?.nextAt).toBeTruthy()
    expect(r.success && r.message).toContain("Следующая разрешённая дата")
  })

  it("правила не проверены — отметка ставится, дата не считается", async () => {
    db.promoVenue.findUnique.mockResolvedValue({ ...venue({ rulesStatus: "NEEDS_CHECK", minDaysApart: null }) })
    const r = await markVenuePosted("v1")
    expect(r.success && r.data?.nextAt).toBeNull()
    expect(r.success && r.message).toContain("Правила не проверены")
  })

  it("платную площадку отметить нельзя", async () => {
    db.promoVenue.findUnique.mockResolvedValue({ ...venue({ cost: "PAID" }) })
    expect((await markVenuePosted("v1")).success).toBe(false)
    expect(db.promoVenue.update).not.toHaveBeenCalled()
  })

  it("частота: только 1–365 или пусто", async () => {
    expect((await updateVenueRules("v1", { minDaysApart: 0 })).success).toBe(false)
    db.promoVenue.updateMany.mockResolvedValue({ count: 1 })
    expect((await updateVenueRules("v1", { minDaysApart: null, confirmed: true })).success).toBe(true)
  })
})

describe("поиск новых площадок", () => {
  it("robots.txt: запрет для нашего бота или для всех соблюдается", () => {
    const robots = "User-agent: ClaudeBot\nDisallow: /\n\nUser-agent: *\nDisallow: /user/\nDisallow: /api/"
    expect(robotsAllows(robots, "/help/resources")).toBe(true)
    expect(robotsAllows(robots, "/api/x")).toBe(false)
    expect(robotsAllows("User-agent: StudioLexIvritBot\nDisallow: /", "/help")).toBe(false)
  })

  it("из каталога берутся только подходящие группы, без работы и аренды, без закрытых ссылок-приглашений", () => {
    const html = `
      <a href="https://www.facebook.com/groups/1684305088524622">Нетания по-русски 🇮🇱</a>
      <a href="https://www.facebook.com/groups/haifajobs">Есть работа Хайфа</a>
      <a href="https://www.facebook.com/groups/arendabezmaklera">Аренда Без Маклера</a>
      <a href="https://telegram.me/olimhadashim">Новый Репатриант</a>
      <a href="https://telegram.me/+wcuClclzwdEzNmEy">Жилье, Аренда в Нагарии</a>
      <a href="https://www.facebook.com/groups/1305234779500356">Доска-Объявлений.IL</a>`
    const found = extractCatalogVenues(html)
    expect(found.map((f) => f.url)).toEqual([
      "https://facebook.com/groups/1684305088524622",
      "https://t.me/olimhadashim",
      "https://facebook.com/groups/1305234779500356",
    ])
    expect(found[0].geo).toBe("Нетания")
    expect(found[1].category).toBe("olim")
  })
})

describe("ежедневная очередь", () => {
  const morning = new Date("2026-12-07T07:00:00Z") // 09:00 в Израиле

  it("до 08:00 по Израилю ничего не делает", async () => {
    const r = await runMarketingDaily(new Date("2026-12-07T04:00:00Z"))
    expect(r).toEqual({ skipped: "early" })
    expect(db.reminderLog.create).not.toHaveBeenCalled()
  })

  it("один раз в день", async () => {
    db.reminderLog.findUnique.mockResolvedValue({ key: "mkt-daily:2026-12-07" })
    expect(await runMarketingDaily(morning)).toEqual({ skipped: "done" })
    expect(notifyTeachers).not.toHaveBeenCalled()
  })

  it("при «Стоп» — ничего, кроме записи в журнал", async () => {
    db.reminderLog.findUnique.mockResolvedValue(null)
    db.reminderLog.create.mockResolvedValue({})
    db.siteSettings.findUnique.mockResolvedValue({ value: { stopped: true } })
    expect(await runMarketingDaily(morning)).toEqual({ skipped: "stopped" })
    expect(db.promoVenue.findMany).not.toHaveBeenCalled()
    expect(notifyTeachers).not.toHaveBeenCalled()
  })

  it("готовит тексты для очереди и присылает одну сводку; Facebook не проверяется", async () => {
    db.reminderLog.findUnique.mockResolvedValue(null)
    db.reminderLog.create.mockResolvedValue({})
    db.promoVenue.findMany.mockResolvedValue([
      { ...venue({ id: "a", priority: 1 }), name: "Орбита", url: "https://www.facebook.com/groups/x", language: "русский", audience: null, category: "board", linksAllowed: false, utmKey: "a", adText: null, linkStatus: null, linkCheckedAt: null },
      { ...venue({ id: "b", rulesStatus: "NEEDS_CHECK" }), name: "Чат", url: "https://www.facebook.com/groups/y", language: "русский", audience: null, category: "city", linksAllowed: null, utmKey: "b", adText: null, linkStatus: null, linkCheckedAt: null },
    ])
    const r = await runMarketingDaily(morning)
    expect(r).toMatchObject({ post: 1, check: 1, texts: 1 })
    const upd = db.promoVenue.update.mock.calls.map((c) => c[0] as { where: { id: string }; data: Record<string, unknown> })
    expect(upd.find((u) => u.where.id === "a" && u.data.adText)).toBeTruthy()
    expect(upd.filter((u) => u.data.linkStatus === "SKIPPED")).toHaveLength(2)
    expect(notifyTeachers).toHaveBeenCalledTimes(1)
    expect(String(vi.mocked(notifyTeachers).mock.calls[0][1])).toContain("Разместить: Орбита")
  })
})
