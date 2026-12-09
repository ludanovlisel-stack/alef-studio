import { db } from "@/server/db"
import { marketingOwner } from "@/server/services/marketing"

// Everything the marketing section did: AI requests, approvals, publications, the stop button. Newest first.

const LABEL: Record<string, string> = {
  MKT_SETTINGS: "Изменены настройки",
  MKT_STOP: "Все автоматизации остановлены",
  MKT_RESUME: "Автоматизации включены",
  MKT_AI: "Запрос к ИИ",
  MKT_AI_FAILED: "Ошибка ИИ",
  MKT_POSTS_GENERATED: "ИИ создал черновики",
  MKT_POSTS_FROM_TEMPLATE: "Черновик по шаблону",
  MKT_POST_CREATED: "Черновик создан вручную",
  MKT_POST_EDITED: "Публикация изменена",
  MKT_POSTS_REVIEW: "Отправлено на проверку",
  MKT_POSTS_APPROVE: "Публикации утверждены",
  MKT_POSTS_CANCEL: "Публикации отменены",
  MKT_POSTS_RESTORE: "Возвращены в черновики",
  MKT_POSTS_DELETE: "Публикации удалены",
  MKT_POST_SCHEDULED: "Дата публикации",
  MKT_POST_PUBLISHED_MANUALLY: "Отмечено как опубликованное",
  MKT_PROSPECT_ADDED: "Добавлен запрос",
  MKT_PROSPECTS_IMPORTED: "Импорт запросов",
  MKT_PROSPECT_STATUS: "Статус запроса",
  MKT_VENUE_ADDED: "Добавлена площадка",
  MKT_VENUE_POSTED: "Размещение на площадке",
  MKT_CHAT_CLEARED: "Переписка с ИИ очищена",
}
const TASK: Record<string, string> = { posts: "публикации", chat: "чат", prospect_reply: "ответ на запрос", venue_text: "текст для площадки" }
const when = new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Jerusalem", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })

function details(after: unknown): string {
  if (!after || typeof after !== "object") return ""
  const a = after as Record<string, unknown>
  const parts: string[] = []
  if (typeof a.task === "string") parts.push(TASK[a.task] ?? a.task)
  if (typeof a.count === "number") parts.push(`штук: ${a.count}`)
  if (typeof a.changed === "number") parts.push(`изменено: ${a.changed}`)
  if (typeof a.added === "number") parts.push(`добавлено: ${a.added}`)
  if (typeof a.status === "string") parts.push(a.status)
  if (a.backToDraft === true) parts.push("вернулась в черновики")
  if (typeof a.error === "string") parts.push(a.error)
  if (typeof a.at === "string") parts.push(when.format(new Date(a.at)))
  return parts.join(" · ")
}

export default async function MarketingLogPage() {
  if (!(await marketingOwner())) return null
  const rows = await db.auditLog.findMany({ where: { action: { startsWith: "MKT_" } }, orderBy: { createdAt: "desc" }, take: 200 })
  if (!rows.length) return <p className="text-muted-foreground">Журнал пуст: раздел ещё ничего не делал.</p>
  return (
    <div className="lx-glass lx-rim rounded-card divide-y divide-[rgba(245,233,213,0.08)]">
      {rows.map((r) => (
        <div key={r.id} className="px-4 py-2.5 text-small flex flex-wrap gap-x-3 gap-y-0.5">
          <span className="text-muted-foreground w-32 shrink-0">{when.format(r.createdAt)}</span>
          <span className="font-medium">{LABEL[r.action] ?? r.action}</span>
          <span className="text-muted-foreground break-words">{details(r.after)}</span>
          {!r.userId && <span className="text-label text-muted-foreground">(автоматически)</span>}
        </div>
      ))}
    </div>
  )
}
