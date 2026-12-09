import Link from "next/link"
import { db } from "@/server/db"
import { getMarketingSettings, marketingOwner } from "@/server/services/marketing"
import { POST_STATUS_LABEL, PLATFORMS, type PostStatus } from "@/lib/marketing"

// The content calendar: five weeks from this Sunday, Israel time. Dates are set on the «Публикации» page.

const TZ = "Asia/Jerusalem"
const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d)
const time = (d: Date) => new Intl.DateTimeFormat("ru-RU", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(d)
const dayLabel = (key: string) => new Intl.DateTimeFormat("ru-RU", { timeZone: "UTC", day: "numeric", month: "short" }).format(new Date(`${key}T12:00:00Z`))
const WEEKDAYS = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"]

export default async function MarketingCalendarPage() {
  if (!(await marketingOwner())) return null
  const s = await getMarketingSettings()
  // This week's Sunday in Israel, as a calendar day (noon UTC avoids zone edges)
  const today = dayKey(new Date())
  const todayNoon = new Date(`${today}T12:00:00Z`)
  const sunday = new Date(todayNoon.getTime() - todayNoon.getUTCDay() * 86_400_000)
  const days = Array.from({ length: 35 }, (_, i) => new Date(sunday.getTime() + i * 86_400_000).toISOString().slice(0, 10))
  const from = new Date(sunday.getTime() - 86_400_000)
  const to = new Date(sunday.getTime() + 36 * 86_400_000)

  const [scheduled, published, undated] = await Promise.all([
    db.marketingPost.findMany({ where: { deletedAt: null, scheduledAt: { gte: from, lt: to }, status: { in: ["DRAFT", "REVIEW", "APPROVED", "SCHEDULED", "PUBLISHING", "FAILED"] } }, orderBy: { scheduledAt: "asc" } }),
    db.marketingPost.findMany({ where: { deletedAt: null, status: "PUBLISHED", publishedAt: { gte: from, lt: to } }, orderBy: { publishedAt: "asc" } }),
    db.marketingPost.count({ where: { deletedAt: null, status: "APPROVED", scheduledAt: null } }),
  ])
  const items = [
    ...scheduled.map((p) => ({ p, at: p.scheduledAt! })),
    ...published.map((p) => ({ p, at: p.publishedAt! })),
  ]
  const byDay = new Map<string, typeof items>()
  for (const it of items) {
    const k = dayKey(it.at)
    byDay.set(k, [...(byDay.get(k) ?? []), it])
  }

  return (
    <div className="space-y-4">
      <p className="text-small text-muted-foreground">
        План: {s.postsPerWeek} публикаций в неделю. Дату ставьте на странице <Link href="/teacher/marketing/posts" className="underline">«Публикации»</Link>.
        {undated > 0 && <> Утверждённых без даты: <b className="text-foreground">{undated}</b>.</>}
        {" "}Публикация на страницу Facebook и в Telegram по расписанию появится на следующем этапе; пока дата — это напоминание для вас.
      </p>
      {items.length === 0 && <p className="text-small text-muted-foreground">На эти пять недель ничего не запланировано.</p>}
      {Array.from({ length: 5 }, (_, w) => {
        const week = days.slice(w * 7, w * 7 + 7)
        const count = week.reduce((n, d) => n + (byDay.get(d)?.length ?? 0), 0)
        return (
          <section key={w} className="space-y-2">
            <div className="text-label text-muted-foreground">
              {dayLabel(week[0])} — {dayLabel(week[6])}: {count} из {s.postsPerWeek}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
              {week.map((d, i) => (
                <div key={d} className={`lx-glass lx-rim rounded-card p-2 min-h-[84px] ${d === today ? "ring-2 ring-[rgba(229,195,138,0.6)]" : ""} ${d < today ? "opacity-60" : ""}`}>
                  <div className="text-label text-muted-foreground">{WEEKDAYS[i]}, {dayLabel(d)}</div>
                  <ul className="mt-1 space-y-1">
                    {(byDay.get(d) ?? []).map(({ p, at }) => (
                      <li key={p.id} className="text-label leading-snug">
                        <span className="text-muted-foreground">{time(at)}</span>{" "}
                        <span className="font-medium break-words">{p.title}</span>
                        <div className="text-label text-muted-foreground">
                          {POST_STATUS_LABEL[p.status as PostStatus] ?? p.status} · {PLATFORMS.find((x) => x.key === p.platform)?.label ?? p.platform}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
