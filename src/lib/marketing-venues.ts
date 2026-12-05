// Free venues: when the next ad is allowed, the daily queue, ready-made ad texts, links and discovery.
// Nothing here guesses a venue's rules: an unknown frequency stays unknown («Требуется проверка»).

import { israelIso } from "@/lib/israel-time"

/** The studio's offer, word for word as the owner gave it. Ads use only these facts. */
export const STUDIO_OFFER = {
  lessons: "Индивидуальные онлайн-уроки иврита",
  who: "Для взрослых и детей",
  price: "70 ₪ за 60 минут",
  trial: "Первый пробный урок — бесплатно",
  platform: "Собственная интерактивная образовательная платформа",
  site: "https://www.studiolexivrit.com/",
} as const

export const SITE_HOST = "www.studiolexivrit.com"

export interface VenueRules {
  active: boolean
  cost: string
  rulesStatus: string
  oneTime: boolean
  minDaysApart: number | null
  allowedWeekdays: number[]
  lastPostedAt: Date | null
  postponedUntil: Date | null
}

const DAY = 86_400_000
const TZ = "Asia/Jerusalem"

/** «2026-12-06» — the calendar day in Israel */
export const israelDay = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d)

/** 0 = Sunday … 6 = Saturday, in Israel */
export function israelWeekday(d: Date) {
  const w = new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short" }).format(d)
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(w)
}

/** Midnight in Israel at the start of the given day */
const startOfIsraelDay = (d: Date) => new Date(israelIso(`${israelDay(d)}T00:00`))

export const WEEKDAY_LABEL = ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"]

/**
 * The earliest moment the next ad may go to this venue, or null when it cannot be known:
 * excluded, paid, rules not checked, a one-time profile already placed, or the rules give no frequency.
 */
export function nextAllowedAt(v: VenueRules, now = new Date()): Date | null {
  if (!v.active || v.cost === "PAID" || v.rulesStatus !== "CONFIRMED") return null
  if (v.oneTime && v.lastPostedAt) return null
  let at = now
  if (v.lastPostedAt) {
    if (v.minDaysApart) at = new Date(v.lastPostedAt.getTime() + v.minDaysApart * DAY)
    // «only on Sundays» and nothing about how often: the next allowed day after the last post
    else if (v.allowedWeekdays.length) at = startOfIsraelDay(new Date(v.lastPostedAt.getTime() + DAY))
    else return null
  }
  if (v.postponedUntil && v.postponedUntil > at) at = v.postponedUntil
  if (v.allowedWeekdays.length) {
    for (let i = 0; i < 8 && !v.allowedWeekdays.includes(israelWeekday(at)); i++) at = startOfIsraelDay(new Date(at.getTime() + DAY + 3_600_000))
  }
  return at
}

export type VenueState = "excluded" | "paid" | "needs_check" | "postponed" | "placed" | "unknown_freq" | "wait" | "ready"

export const VENUE_STATE_LABEL: Record<VenueState, string> = {
  excluded: "Исключена",
  paid: "Платно — не используем",
  needs_check: "Требуется проверка",
  postponed: "Отложена",
  placed: "Размещено (профиль)",
  unknown_freq: "Частота неизвестна — требуется проверка",
  wait: "Ждём разрешённой даты",
  ready: "Можно размещать",
}

export function venueState(v: VenueRules, now = new Date()): VenueState {
  if (!v.active) return "excluded"
  if (v.cost === "PAID") return "paid"
  if (v.postponedUntil && v.postponedUntil > now && v.rulesStatus !== "CONFIRMED") return "postponed"
  if (v.rulesStatus !== "CONFIRMED") return "needs_check"
  if (v.oneTime && v.lastPostedAt) return "placed"
  const next = nextAllowedAt(v, now)
  if (!next) return "unknown_freq"
  if (v.postponedUntil && v.postponedUntil > now && next.getTime() === v.postponedUntil.getTime()) return "postponed"
  return next <= now ? "ready" : "wait"
}

export interface QueueVenue extends VenueRules { id: string; priority: number }

/**
 * Today's recommendations: where to post (rules checked, date reached), and whose rules to check first.
 * Highest priority first, then the venue that waited longest.
 */
export function dailyQueue<T extends QueueVenue>(venues: T[], now = new Date(), limits = { post: 5, check: 3 }) {
  const byPriority = (a: T, b: T) =>
    a.priority - b.priority || (a.lastPostedAt?.getTime() ?? 0) - (b.lastPostedAt?.getTime() ?? 0)
  const post = venues.filter((v) => venueState(v, now) === "ready").sort(byPriority).slice(0, limits.post)
  const check = venues
    .filter((v) => { const st = venueState(v, now); return st === "needs_check" || st === "unknown_freq" })
    .sort(byPriority)
    .slice(0, limits.check)
  return { post, check }
}

// ─── Links ───────────────────────────────────────────────────────────────────

/** One form of a venue address, to find duplicates: https, no www, t.me for telegram.me, no trailing slash, no query */
export function normalizeVenueUrl(raw: string): string | null {
  try {
    const u = new URL(raw.trim())
    if (u.protocol !== "https:" && u.protocol !== "http:") return null
    let host = u.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\.facebook\.com$/, "facebook.com")
    if (host === "telegram.me") host = "t.me"
    let path = u.pathname.replace(/\/+$/, "")
    if (host === "t.me" || host === "facebook.com") path = path.toLowerCase()
    return `https://${host}${path}`
  } catch {
    return null
  }
}

/** A short tag for the ad link (utm_source): requests from this venue are counted by it */
export function utmKeyFor(url: string): string {
  const n = normalizeVenueUrl(url) ?? url
  const u = new URL(n)
  const parts = u.pathname.split("/").filter(Boolean)
  let key: string
  if (u.hostname === "t.me") key = `tg-${parts[0] ?? "x"}`
  else if (u.hostname === "facebook.com") key = `fb-${parts[parts.length - 1] ?? "x"}`
  else key = u.hostname.replace(/\.(co\.il|com|info|app|org|net|il)$/, "").replace(/\./g, "-")
  return key.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40) || "venue"
}

/** The site link with the venue's tag */
export const venueLink = (utmKey: string | null) =>
  utmKey ? `${STUDIO_OFFER.site}?utm_source=${encodeURIComponent(utmKey)}&utm_medium=venue` : STUDIO_OFFER.site

// ─── Ad texts without AI ─────────────────────────────────────────────────────

export interface AdVenue { language: string | null; audience: string | null; category: string; linksAllowed: boolean | null; utmKey: string | null }

const isEnglish = (lang: string | null) => !!lang && /англ|english|en\b/i.test(lang)
export const isHebrewVenue = (lang: string | null) => !!lang && /иврит|hebrew|עברית/i.test(lang) && !/рус/i.test(lang)

/**
 * A ready ad from the studio's own facts only. Three wordings, chosen by `variant`.
 * Where links are forbidden, the text names the studio instead of giving the address.
 * Hebrew-language venues get no template: Hebrew texts are written or checked by the teacher.
 */
export function venueAdTemplate(v: AdVenue, variant = 0): string | null {
  if (isHebrewVenue(v.language)) return null
  const link = v.linksAllowed === false ? null : venueLink(v.utmKey)
  if (isEnglish(v.language)) {
    return [
      "Online Hebrew lessons — one-to-one, for adults and children",
      "• 60 minutes — 70 ₪",
      "• The first trial lesson is free",
      "• The studio's own interactive learning platform: lessons, exercises and flashcards between classes",
      link ? `Book a lesson: ${link}` : "Search for «Studio Lex Ivrit» to book a lesson.",
    ].join("\n")
  }
  const contact = link ? `Запись: ${link}` : "Запись — на сайте студии: найдите в поиске «Studio Lex Ivrit»."
  const parents = /родител|дет|мам/i.test(`${v.audience ?? ""} ${v.category}`)
  const olim = /репатри|олим|алия|masa/i.test(`${v.audience ?? ""} ${v.category}`)
  const variants = [
    [
      "Иврит онлайн — индивидуальные уроки для взрослых и детей",
      "",
      "• Занятия один на один, 60 минут — 70 ₪",
      "• Первый пробный урок — бесплатно",
      "• Собственная интерактивная платформа: уроки, упражнения и карточки между занятиями",
      "",
      contact,
    ],
    [
      parents ? "Ищете преподавателя иврита для ребёнка или для себя?" : olim ? "Учите иврит после переезда? Можно онлайн и индивидуально." : "Хотите заговорить на иврите увереннее?",
      "",
      "Studio Lex Ivrit — индивидуальные онлайн-уроки иврита для взрослых и детей.",
      "60 минут — 70 ₪. Первый пробный урок бесплатный: познакомимся, определим уровень и составим план.",
      "Между уроками — своя интерактивная платформа с заданиями и карточками.",
      "",
      contact,
    ],
    [
      "Индивидуальные уроки иврита онлайн",
      "Взрослые и дети · 60 минут · 70 ₪",
      "Первый урок — пробный и бесплатный.",
      "Занятия на собственной интерактивной образовательной платформе студии.",
      "",
      contact,
    ],
  ]
  return variants[((variant % variants.length) + variants.length) % variants.length].join("\n")
}

// ─── Discovery from a public catalogue ───────────────────────────────────────

export const DISCOVERY_SOURCES = ["https://il4ru.com/help/resources"] as const
export const BOT_UA = "StudioLexIvritBot/1.0 (+https://www.studiolexivrit.com/)"

/** Is this path allowed for our bot by robots.txt? (the group for our bot, else «*») */
export function robotsAllows(robots: string, path: string, ua = "StudioLexIvritBot"): boolean {
  const groups: Array<{ agents: string[]; rules: Array<{ allow: boolean; path: string }> }> = []
  let cur: (typeof groups)[number] | null = null
  let lastWasAgent = false
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim()
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line)
    if (!m) continue
    const key = m[1].toLowerCase()
    const val = m[2].trim()
    if (key === "user-agent") {
      if (!cur || !lastWasAgent) { cur = { agents: [], rules: [] }; groups.push(cur) }
      cur.agents.push(val.toLowerCase())
      lastWasAgent = true
    } else {
      lastWasAgent = false
      if (cur && (key === "allow" || key === "disallow") && val) cur.rules.push({ allow: key === "allow", path: val })
    }
  }
  const mine = groups.find((g) => g.agents.some((a) => a !== "*" && ua.toLowerCase().includes(a))) ?? groups.find((g) => g.agents.includes("*"))
  if (!mine) return true
  let best: { allow: boolean; path: string } | null = null
  for (const r of mine.rules) if (path.startsWith(r.path) && (!best || r.path.length > best.path.length)) best = r
  return best ? best.allow : true
}

export interface FoundVenue { url: string; name: string; category: string; geo: string | null }

const CITIES: Array<[RegExp, string]> = [
  [/хайф|крайот/i, "Хайфа"], [/тель[- ]?авив/i, "Тель-Авив"], [/ришон/i, "Ришон-ле-Цион"], [/бат[- ]?ям/i, "Бат-Ям"],
  [/холон/i, "Холон"], [/ашдод/i, "Ашдод"], [/ашкелон/i, "Ашкелон"], [/петах|птах/i, "Петах-Тиква"], [/нетани/i, "Нетания"],
  [/рамат[- ]?ган|гиватаим/i, "Рамат-Ган"], [/иерусалим/i, "Иерусалим"], [/беэр|бер[- ]?шев/i, "Беэр-Шева"], [/нагари|акко/i, "Нагария"],
]
const SKIP = /работ|ваканс|подработ|аренд|жиль|квартир|авто|машин|красот|кошк|собак|животн|новост|политик|юмор|знакомств/i
const WANT = /объявлен|доска|по-русски|репатри|олим|алия|алии|мам|родител|дет|услуг|наш город|чат/i

/** Links to Facebook groups and Telegram chats from a catalogue page, only the kinds that fit a tutor's ad */
export function extractCatalogVenues(html: string, limit = 60): FoundVenue[] {
  const out: FoundVenue[] = []
  const seen = new Set<string>()
  const re = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(html)) && out.length < limit) {
    const href = m[1].replace(/&amp;/g, "&")
    const name = m[2].replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim().slice(0, 160)
    if (!name) continue
    const isFb = /^https?:\/\/(www\.|m\.)?facebook\.com\/groups\//i.test(href)
    const isTg = /^https?:\/\/(t|telegram)\.me\/[A-Za-z0-9_]{4,}\/?$/i.test(href) // public @names only: invite links (+…) are private
    if (!isFb && !isTg) continue
    if (SKIP.test(name) || !WANT.test(name)) continue
    const url = normalizeVenueUrl(href)
    if (!url || seen.has(url)) continue
    seen.add(url)
    const olim = /репатри|олим|алия|алии/i.test(name)
    const parents = /мам|родител|дет/i.test(name)
    const ads = /объявлен|доска|услуг/i.test(name)
    out.push({
      url,
      name,
      category: olim ? "olim" : parents ? "parents" : isTg ? "telegram" : ads ? "facebook_group" : "city",
      geo: CITIES.find(([r]) => r.test(name))?.[1] ?? null,
    })
  }
  return out
}
