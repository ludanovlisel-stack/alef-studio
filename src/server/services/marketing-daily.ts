import { db } from "@/server/db"
import { escapeHtml, notifyTeachers } from "@/server/services/notify"
import { getMarketingSettings, logMarketing } from "@/server/services/marketing"
import { mayAutoDraft } from "@/lib/marketing"
import {
  BOT_UA, DISCOVERY_SOURCES, dailyQueue, extractCatalogVenues, israelDay, israelWeekday, normalizeVenueUrl, robotsAllows,
  utmKeyFor, venueAdTemplate,
} from "@/lib/marketing-venues"

// Once a day (the first scheduler run after 08:00 in Israel): the venue queue for today, ready texts for it,
// a check of venue links, new venues from public catalogues (Sundays), and one short Telegram note to the owner.
// Nothing is published anywhere. The stop button stops all of it.

const START_HOUR = 8
const LINKS_PER_DAY = 15
const NEW_PER_RUN = 20

const hourInIsrael = (d: Date) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", hourCycle: "h23" }).format(d))

async function claimOnce(key: string) {
  if (await db.reminderLog.findUnique({ where: { key } })) return false
  try {
    await db.reminderLog.create({ data: { key } })
    return true
  } catch {
    return false
  }
}

async function get(url: string, ms = 8000) {
  return fetch(url, { headers: { "User-Agent": BOT_UA, Accept: "text/html,*/*" }, redirect: "follow", signal: AbortSignal.timeout(ms) })
}

/** OK | BROKEN | SKIPPED. Facebook pages need a login, so they are not checked. */
export async function checkVenueLink(url: string): Promise<"OK" | "BROKEN" | "SKIPPED" | null> {
  const n = normalizeVenueUrl(url)
  if (!n) return "BROKEN"
  if (n.startsWith("https://facebook.com/")) return "SKIPPED"
  try {
    const res = await get(url)
    if (n.startsWith("https://t.me/")) {
      const html = await res.text()
      // A real chat or channel has a title on its preview page
      return /tgme_page_title/.test(html) ? "OK" : "BROKEN"
    }
    if (res.status === 404 || res.status === 410) return "BROKEN"
    return res.status < 400 ? "OK" : null
  } catch (e) {
    // No such host → broken; a timeout or a refusal tells nothing
    return /ENOTFOUND|EAI_AGAIN/.test(String((e as { cause?: unknown })?.cause ?? e)) ? "BROKEN" : null
  }
}

/** New venues from the public catalogues, if their robots.txt allows us. Added as «Требуется проверка». */
export async function discoverVenues(): Promise<{ added: string[]; skipped: string[] }> {
  const added: string[] = []
  const skipped: string[] = []
  const known = new Set(
    (await db.promoVenue.findMany({ select: { url: true } })).map((v) => normalizeVenueUrl(v.url)).filter(Boolean) as string[],
  )
  for (const source of DISCOVERY_SOURCES) {
    const u = new URL(source)
    try {
      const robots = await (await get(`${u.origin}/robots.txt`)).text().catch(() => "")
      if (!robotsAllows(robots, u.pathname)) { skipped.push(`${source}: запрещено robots.txt`); continue }
      const html = await (await get(source, 12000)).text()
      for (const f of extractCatalogVenues(html)) {
        if (added.length >= NEW_PER_RUN) break
        if (known.has(f.url)) continue
        known.add(f.url)
        let key = utmKeyFor(f.url)
        if (await db.promoVenue.findUnique({ where: { utmKey: key } })) key = `${key}-${Date.now().toString(36).slice(-4)}`
        await db.promoVenue.create({
          data: {
            name: f.name, url: f.url, category: f.category, geo: f.geo, language: "русский",
            priority: 3, rulesStatus: "NEEDS_CHECK", minDaysApart: null, utmKey: key, discoveredFrom: source,
          },
        })
        added.push(f.name)
      }
    } catch (e) {
      skipped.push(`${source}: ${String(e).slice(0, 120)}`)
    }
  }
  return { added, skipped }
}

export async function runMarketingDaily(now = new Date()) {
  if (hourInIsrael(now) < START_HOUR) return { skipped: "early" as const }
  const today = israelDay(now)
  if (!(await claimOnce(`mkt-daily:${today}`))) return { skipped: "done" as const }

  const s = await getMarketingSettings()
  if (s.stopped) {
    await logMarketing(null, "DAILY_SKIPPED", "venue", null, { reason: "stopped" })
    return { skipped: "stopped" as const }
  }

  // 1. Today's queue; ready texts from the studio's own facts for venues that have none
  const venues = await db.promoVenue.findMany()
  const queue = dailyQueue(venues, now)
  let texts = 0
  if (mayAutoDraft(s)) {
    for (const v of queue.post) {
      if (v.adText) continue
      const t = venueAdTemplate(v, 0)
      if (!t) continue
      await db.promoVenue.update({ where: { id: v.id }, data: { adText: t } })
      texts++
    }
  }

  // 2. Links: a few each day, the longest unchecked first
  const toCheck = venues
    .filter((v) => v.active)
    .sort((a, b) => (a.linkCheckedAt?.getTime() ?? 0) - (b.linkCheckedAt?.getTime() ?? 0))
    .slice(0, LINKS_PER_DAY)
  const results = await Promise.all(toCheck.map(async (v) => ({ v, status: await checkVenueLink(v.url) })))
  const broken: string[] = []
  for (const { v, status } of results) {
    await db.promoVenue.update({ where: { id: v.id }, data: { linkCheckedAt: now, ...(status ? { linkStatus: status } : {}) } })
    if (status === "BROKEN" && v.linkStatus !== "BROKEN") broken.push(v.name)
  }

  // 3. New venues from public catalogues — on Sundays
  const found = israelWeekday(now) === 0 && mayAutoDraft(s) ? await discoverVenues() : { added: [], skipped: [] }

  await logMarketing(null, "DAILY", "venue", null, {
    post: queue.post.length, check: queue.check.length, texts, checked: results.length, broken: broken.length, added: found.added.length,
  })

  // 4. One note to the owner, only when there is something to do
  if (queue.post.length || queue.check.length || found.added.length || broken.length) {
    const lines = ["<b>Маркетинг на сегодня</b>"]
    if (queue.post.length) lines.push(`Разместить: ${queue.post.map((v) => escapeHtml(v.name)).join("; ")}`)
    if (queue.check.length) lines.push(`Проверить правила: ${queue.check.map((v) => escapeHtml(v.name)).join("; ")}`)
    if (found.added.length) lines.push(`Найдены новые площадки (нужна проверка): ${found.added.length}`)
    if (broken.length) lines.push(`Ссылка не открывается: ${broken.map(escapeHtml).join("; ")}`)
    await notifyTeachers("reminders", lines.join("\n"), { label: "Открыть площадки", path: "/teacher/marketing/venues" })
  }
  return { post: queue.post.length, check: queue.check.length, texts, checked: results.length, broken: broken.length, added: found.added.length }
}
