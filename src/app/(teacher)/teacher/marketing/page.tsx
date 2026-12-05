import Link from "next/link"
import { AlertCircle, CheckCircle2, Circle } from "lucide-react"
import { db } from "@/server/db"
import { aiUsageToday, geminiConfigured, getMarketingSettings, marketingOwner } from "@/server/services/marketing"
import { FUNNEL_LABEL, FUNNEL_STAGES, POST_STATUS_LABEL, stageOf, type PostStatus } from "@/lib/marketing"
import { dailyQueue } from "@/lib/marketing-venues"

// The control centre: only real numbers from the database. Where there is no data yet, it says so.

const DAY = 86_400_000
/** The moment of this request (the page is rendered on each visit) */
const requestTime = () => Date.now()

export default async function MarketingOverview() {
  if (!(await marketingOwner())) return null
  const now = requestTime()
  const [s, usage, inquiries, postGroups, published7, venues, newProspects, settingsRow] = await Promise.all([
    getMarketingSettings(),
    aiUsageToday(),
    db.inquiry.findMany({ select: { stage: true, status: true, createdAt: true, source: true, trialAt: true } }),
    db.marketingPost.groupBy({ by: ["status"], where: { deletedAt: null }, _count: true }),
    db.marketingPost.count({ where: { status: "PUBLISHED", publishedAt: { gte: new Date(now - 7 * DAY) } } }),
    db.promoVenue.findMany({ where: { active: true } }),
    db.prospect.count({ where: { status: "NEW" } }),
    db.siteSettings.findUnique({ where: { key: "marketing.settings" }, select: { updatedAt: true } }),
  ])
  const needReview = await db.marketingPost.count({ where: { deletedAt: null, OR: [{ status: "REVIEW" }, { status: "DRAFT", needsReview: true }] } })

  const staged = inquiries.map((i) => ({ ...i, stage: stageOf(i) }))
  const last30 = staged.filter((i) => i.createdAt.getTime() >= now - 30 * DAY)
  const students = staged.filter((i) => i.stage === "STUDENT").length
  const unanswered = staged.filter((i) => i.stage === "NEW" && i.createdAt.getTime() < now - DAY).length
  const trialNoResult = staged.filter((i) => i.stage === "TRIAL_BOOKED" && i.trialAt && i.trialAt.getTime() < now).length
  const bySource = new Map<string, number>()
  for (const i of last30) bySource.set(i.source || "не указан", (bySource.get(i.source || "не указан") ?? 0) + 1)
  const posts = Object.fromEntries(postGroups.map((g) => [g.status, g._count])) as Partial<Record<PostStatus, number>>
  const queue = dailyQueue(venues, new Date(now))

  const attention = [
    !geminiConfigured() && { text: "ИИ не подключён: нужен бесплатный ключ Gemini (инструкция в «Настройках»). Пока всё работает по шаблонам.", href: "/teacher/marketing/settings" },
    unanswered > 0 && { text: `Заявки без ответа больше суток: ${unanswered}`, href: "/teacher/inquiries" },
    trialNoResult > 0 && { text: `Пробное занятие прошло, итог не отмечен: ${trialNoResult}`, href: "/teacher/inquiries" },
    needReview > 0 && { text: `Публикации ждут вашей проверки: ${needReview}`, href: "/teacher/marketing/posts" },
    (posts.FAILED ?? 0) > 0 && { text: `Публикации с ошибкой: ${posts.FAILED}`, href: "/teacher/marketing/posts" },
    newProspects > 0 && { text: `Новые найденные запросы: ${newProspects}`, href: "/teacher/marketing/prospects" },
    queue.post.length > 0 && { text: `Очередь на сегодня: разместить на площадках — ${queue.post.length}`, href: "/teacher/marketing/venues" },
    queue.check.length > 0 && { text: `Проверить правила площадок — ${queue.check.length}`, href: "/teacher/marketing/venues" },
  ].filter(Boolean) as Array<{ text: string; href: string }>

  const setup = [
    { done: geminiConfigured(), text: "Подключить бесплатный ИИ (Gemini)", href: "/teacher/marketing/settings" },
    { done: !!settingsRow, text: "Проверить текст «О студии» и предложение в настройках", href: "/teacher/marketing/settings" },
    { done: venues.length > 0, text: "Добавить первые бесплатные площадки", href: "/teacher/marketing/venues" },
    { done: (posts.PUBLISHED ?? 0) > 0, text: "Утвердить и разместить первую публикацию", href: "/teacher/marketing/posts" },
    { done: false, text: "Подключить страницу Facebook (следующий этап)", href: null },
    { done: false, text: "Счётчик посещений сайта без cookies (следующий этап)", href: null },
  ]

  return (
    <div className="space-y-5">
      <section className="lx-glass lx-rim rounded-2xl p-4 md:p-5">
        <h2 className="font-semibold mb-3">Требуется моё внимание</h2>
        {attention.length === 0 ? (
          <p className="text-sm text-muted-foreground flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Сейчас ничего не ждёт вашего решения.</p>
        ) : (
          <ul className="space-y-2">
            {attention.map((a) => (
              <li key={a.text}>
                <Link href={a.href} className="flex items-start gap-2 text-sm hover:underline">
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-amber-400" /> {a.text}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Цель" value={`${students} из ${s.goalStudents}`} hint="учеников пришли через заявки (этап «Стал учеником»)" />
        <Stat label="Заявки за 30 дней" value={String(last30.length)} hint={`всего заявок: ${inquiries.length}`} />
        <Stat label="Публикаций за 7 дней" value={`${published7} из ${s.postsPerWeek}`} hint="по плану на неделю" />
        <Stat label="ИИ сегодня" value={geminiConfigured() ? `${usage.requests} из ${s.aiDailyLimit}` : "не подключён"} hint={usage.failures ? `ошибок: ${usage.failures}` : "запросов к бесплатному Gemini"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="lx-glass lx-rim rounded-2xl p-4 md:p-5">
          <h2 className="font-semibold mb-1">Воронка заявок</h2>
          <p className="text-xs text-muted-foreground mb-3">Посетители сайта: данных пока нет — счётчик появится на следующем этапе.</p>
          {inquiries.length === 0 ? (
            <p className="text-sm text-muted-foreground">Заявок пока нет.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {FUNNEL_STAGES.map((st) => (
                <li key={st} className="flex justify-between gap-3"><span>{FUNNEL_LABEL[st]}</span><b>{staged.filter((i) => i.stage === st).length}</b></li>
              ))}
            </ul>
          )}
        </section>

        <section className="lx-glass lx-rim rounded-2xl p-4 md:p-5">
          <h2 className="font-semibold mb-1">Откуда заявки (30 дней)</h2>
          <p className="text-xs text-muted-foreground mb-3">Источник записывается с новых заявок: метка utm в ссылке или сайт, с которого пришёл человек.</p>
          {last30.length === 0 ? (
            <p className="text-sm text-muted-foreground">За 30 дней заявок не было.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {[...bySource.entries()].sort((a, b) => b[1] - a[1]).map(([src, n]) => (
                <li key={src} className="flex justify-between gap-3"><span className="truncate">{src}</span><b>{n}</b></li>
              ))}
            </ul>
          )}
        </section>

        <section className="lx-glass lx-rim rounded-2xl p-4 md:p-5">
          <h2 className="font-semibold mb-3">Публикации</h2>
          {postGroups.length === 0 ? (
            <p className="text-sm text-muted-foreground">Публикаций пока нет. <Link href="/teacher/marketing/posts" className="underline">Создать первую</Link></p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {(Object.keys(POST_STATUS_LABEL) as PostStatus[]).filter((k) => posts[k]).map((k) => (
                <li key={k} className="flex justify-between gap-3"><span>{POST_STATUS_LABEL[k]}</span><b>{posts[k]}</b></li>
              ))}
            </ul>
          )}
        </section>

        <section className="lx-glass lx-rim rounded-2xl p-4 md:p-5">
          <h2 className="font-semibold mb-3">Первые шаги</h2>
          <ul className="space-y-2 text-sm">
            {setup.map((x) => (
              <li key={x.text} className="flex items-start gap-2">
                {x.done ? <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0 text-emerald-500" /> : <Circle className="h-4 w-4 mt-0.5 shrink-0 opacity-50" />}
                {x.href && !x.done ? <Link href={x.href} className="hover:underline">{x.text}</Link> : <span className={x.done ? "text-muted-foreground" : ""}>{x.text}</span>}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="lx-glass lx-rim rounded-2xl p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-2xl font-semibold mt-1">{value}</div>
      <div className="text-xs text-muted-foreground mt-1">{hint}</div>
    </div>
  )
}
