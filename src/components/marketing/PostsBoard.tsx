"use client"

import { useMemo, useState, useTransition } from "react"
import { toast } from "sonner"
import { Check, Copy, ExternalLink, Pencil, Sparkles, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  bulkPostAction, createMarketingPost, generateMarketingPosts, markPostPublished, scheduleMarketingPost, updateMarketingPost,
  type BulkPostAction,
} from "@/server/actions/marketing"
import { AUDIENCES, CATEGORIES, EDITABLE_POST, PLATFORMS, POST_STATUS_LABEL, type PostStatus } from "@/lib/marketing"
import { israelDateTime, israelIso, israelLocalInput } from "@/lib/israel-time"
import { fieldClass } from "@/components/ui/input"

export interface PostItem {
  id: string
  title: string
  body: string
  platform: string
  category: string | null
  audience: string | null
  imageText: string | null
  status: string
  needsReview: boolean
  reviewNote: string | null
  seriesId: string | null
  aiGenerated: boolean
  scheduledAt: string | null
  publishedAt: string | null
  externalUrl: string | null
  error: string | null
  createdAt: string
}

const FILTERS = [
  { key: "work", label: "В работе", statuses: ["DRAFT", "REVIEW", "FAILED"] },
  { key: "ready", label: "Утверждённые", statuses: ["APPROVED", "SCHEDULED", "PUBLISHING"] },
  { key: "done", label: "Опубликованные", statuses: ["PUBLISHED"] },
  { key: "cancelled", label: "Отменённые", statuses: ["CANCELLED"] },
] as const

const STATUS_CLASS: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-700 border-gray-200",
  REVIEW: "bg-amber-100 text-amber-800 border-amber-200",
  APPROVED: "bg-sky-100 text-sky-800 border-sky-200",
  SCHEDULED: "bg-violet-100 text-violet-800 border-violet-200",
  PUBLISHING: "bg-violet-100 text-violet-800 border-violet-200",
  PUBLISHED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  FAILED: "bg-red-100 text-red-800 border-red-200",
  CANCELLED: "bg-gray-100 text-gray-500 border-gray-200",
}

const field = `${fieldClass} py-2.5`
const platformLabel = (k: string) => PLATFORMS.find((p) => p.key === k)?.label ?? k

export function PostsBoard({ posts, venues, aiReady }: { posts: PostItem[]; venues: Array<{ id: string; name: string }>; aiReady: boolean }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("work")
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [pending, start] = useTransition()
  const shown = useMemo(() => {
    const f = FILTERS.find((x) => x.key === filter)!
    return posts.filter((p) => (f.statuses as readonly string[]).includes(p.status))
  }, [posts, filter])

  function toggle(id: string) {
    setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  }

  function bulk(action: BulkPostAction) {
    const ids = [...selected].filter((id) => shown.some((p) => p.id === id))
    if (!ids.length) return toast.error("Отметьте публикации галочками")
    if (action === "delete" && !confirm(`Удалить выбранные публикации (${ids.length})? Они пропадут из списка.`)) return
    if (action === "approve") {
      const hebrew = shown.filter((p) => ids.includes(p.id) && p.needsReview).length
      if (hebrew && !confirm(`В ${hebrew} из выбранных есть иврит. Утверждая, вы подтверждаете, что проверили написание и огласовки. Продолжить?`)) return
    }
    start(async () => {
      const res = await bulkPostAction(ids, action)
      if (res.success) { toast.success(res.message); setSelected(new Set()) }
      else toast.error(res.error)
    })
  }

  return (
    <div className="space-y-5">
      <Generator aiReady={aiReady} />

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => { setFilter(f.key); setSelected(new Set()) }}
            className={`h-9 rounded-full px-4 text-sm font-medium ${filter === f.key ? "lx-btn-sand" : "lx-btn-ghost"}`}
          >
            {f.label} ({posts.filter((p) => (f.statuses as readonly string[]).includes(p.status)).length})
          </button>
        ))}
      </div>

      {shown.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label className="flex items-center gap-2 mr-2">
            <input
              type="checkbox"
              checked={shown.every((p) => selected.has(p.id))}
              onChange={(e) => setSelected(e.target.checked ? new Set(shown.map((p) => p.id)) : new Set())}
            />
            Выбрать все
          </label>
          {filter === "work" && <Button size="sm" variant="success" onClick={() => bulk("approve")} disabled={pending}><Check /> Утвердить выбранные</Button>}
          {filter !== "cancelled" && filter !== "done" && <Button size="sm" variant="outline" onClick={() => bulk("cancel")} disabled={pending}>Отменить</Button>}
          {filter === "cancelled" && <Button size="sm" variant="outline" onClick={() => bulk("restore")} disabled={pending}>Вернуть в черновики</Button>}
          {filter !== "done" && <Button size="sm" variant="ghost" onClick={() => bulk("delete")} disabled={pending}>Удалить</Button>}
        </div>
      )}

      {shown.length === 0 ? (
        <p className="text-center py-12 text-muted-foreground">
          {filter === "work" ? "Черновиков нет. Создайте публикации выше." : "Здесь пока пусто."}
        </p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {shown.map((p) => <PostCard key={p.id} post={p} venues={venues} checked={selected.has(p.id)} onCheck={() => toggle(p.id)} />)}
        </div>
      )}
    </div>
  )
}

function Generator({ aiReady }: { aiReady: boolean }) {
  const [topic, setTopic] = useState("")
  const [audience, setAudience] = useState<string>(AUDIENCES[0])
  const [category, setCategory] = useState<string>("useful")
  const [platform, setPlatform] = useState<string>("facebook")
  const [count, setCount] = useState(1)
  const [goal, setGoal] = useState("")
  const [manual, setManual] = useState(false)
  const [body, setBody] = useState("")
  const [pending, start] = useTransition()

  function generate() {
    if (!topic.trim()) return toast.error("Напишите тему")
    start(async () => {
      const res = await generateMarketingPosts({ topic, audience, category, platform, count, goal })
      if (!res.success) { toast.error(res.error); return }
      if (res.data?.fromTemplate) toast.warning(res.message, { duration: 9000 })
      else toast.success(res.message)
      setTopic(""); setGoal("")
    })
  }

  function saveManual() {
    start(async () => {
      const res = await createMarketingPost({ title: topic, body, platform, category, audience })
      if (res.success) { toast.success(res.message); setBody(""); setTopic(""); setManual(false) }
      else toast.error(res.error)
    })
  }

  return (
    <section className="lx-glass lx-rim rounded-2xl p-4 md:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Новая публикация</h2>
        <button className="text-sm underline text-muted-foreground" onClick={() => setManual(!manual)}>
          {manual ? "Создать с помощью ИИ" : "Написать самой"}
        </button>
      </div>
      {!aiReady && !manual && (
        <p className="text-xs text-muted-foreground">ИИ ещё не подключён — будет создан черновик по шаблону, который вы допишете.</p>
      )}
      <input className={field} placeholder={manual ? "Заголовок (для себя)" : "Тема: например, «5 слов для похода в банк»"} value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={300} />
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <select className={field} value={audience} onChange={(e) => setAudience(e.target.value)} aria-label="Аудитория">
          {AUDIENCES.map((a) => <option key={a}>{a}</option>)}
        </select>
        <select className={field} value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Тип">
          {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
        <select className={field} value={platform} onChange={(e) => setPlatform(e.target.value)} aria-label="Площадка">
          {PLATFORMS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
        </select>
        {!manual && (
          <select className={field} value={count} onChange={(e) => setCount(Number(e.target.value))} aria-label="Сколько публикаций">
            {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n === 1 ? "1 публикация" : `Серия из ${n}`}</option>)}
          </select>
        )}
      </div>
      {manual ? (
        <>
          <textarea className={`${field} min-h-[160px]`} placeholder="Текст публикации" value={body} onChange={(e) => setBody(e.target.value)} maxLength={6000} />
          <Button onClick={saveManual} loading={pending} disabled={!body.trim()}>Сохранить черновик</Button>
        </>
      ) : (
        <>
          <input className={field} placeholder="Цель (по желанию): например, записи на пробное от родителей" value={goal} onChange={(e) => setGoal(e.target.value)} maxLength={300} />
          <p className="text-xs text-muted-foreground">Не пишите сюда имена и данные учеников: тексты уходят во внешний ИИ.</p>
          <Button onClick={generate} loading={pending} paw><Sparkles /> Создать черновик{count > 1 ? "и" : ""}</Button>
        </>
      )}
    </section>
  )
}

function PostCard({ post, venues, checked, onCheck }: { post: PostItem; venues: Array<{ id: string; name: string }>; checked: boolean; onCheck: () => void }) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(post.title)
  const [body, setBody] = useState(post.body)
  const [imageText, setImageText] = useState(post.imageText ?? "")
  const [when, setWhen] = useState(israelLocalInput(post.scheduledAt))
  const [publishing, setPublishing] = useState(false)
  const [url, setUrl] = useState("")
  const [venueId, setVenueId] = useState("")
  const [expanded, setExpanded] = useState(false)
  const [pending, start] = useTransition()
  const editable = EDITABLE_POST.includes(post.status as PostStatus)
  const status = post.status as PostStatus

  function save() {
    start(async () => {
      const res = await updateMarketingPost(post.id, { title, body, imageText })
      if (res.success) { toast.success(res.message); setEditing(false) }
      else toast.error(res.error)
    })
  }

  function schedule(value: string) {
    if (value === israelLocalInput(post.scheduledAt)) return
    start(async () => {
      const res = await scheduleMarketingPost(post.id, value ? israelIso(value) : null)
      if (res.success) toast.success(res.message)
      else { toast.error(res.error); setWhen(israelLocalInput(post.scheduledAt)) }
    })
  }

  function approve() {
    if (post.needsReview && !confirm("В тексте есть иврит. Утверждая, вы подтверждаете, что проверили написание и огласовки.")) return
    start(async () => {
      const res = await bulkPostAction([post.id], "approve")
      if (res.success) toast.success("Утверждено")
      else toast.error(res.error)
    })
  }

  function published() {
    start(async () => {
      const res = await markPostPublished(post.id, url, venueId || null)
      if (res.success) { toast.success(res.message); setPublishing(false) }
      else toast.error(res.error)
    })
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(post.body)
      toast.success("Текст скопирован")
    } catch {
      toast.error("Не удалось скопировать")
    }
  }

  const long = post.body.length > 420

  return (
    <article className="lx-glass lx-rim rounded-2xl p-4 space-y-3">
      <div className="flex items-start gap-3">
        <input type="checkbox" className="mt-1" checked={checked} onChange={onCheck} aria-label="Выбрать" />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={`px-2 py-0.5 rounded-full border ${STATUS_CLASS[status] ?? ""}`}>{POST_STATUS_LABEL[status] ?? status}</span>
            {post.needsReview && <span className="px-2 py-0.5 rounded-full border bg-amber-100 text-amber-800 border-amber-200">Проверьте иврит</span>}
            <span className="text-muted-foreground">{platformLabel(post.platform)}</span>
            {post.seriesId && <span className="text-muted-foreground">· серия</span>}
            {post.aiGenerated && <span className="text-muted-foreground">· ИИ</span>}
          </div>
          {editing ? (
            <input aria-label="Заголовок поста" className={`${field} mt-2 font-semibold`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} />
          ) : (
            <h3 className="font-semibold mt-1.5 break-words">{post.title}</h3>
          )}
        </div>
      </div>

      {editing ? (
        <>
          <textarea aria-label="Текст поста" className={`${field} min-h-[220px]`} value={body} onChange={(e) => setBody(e.target.value)} maxLength={6000} />
          <input className={field} placeholder="Фраза для картинки" value={imageText} onChange={(e) => setImageText(e.target.value)} maxLength={200} />
          <div className="flex gap-2">
            <Button size="sm" onClick={save} loading={pending}>Сохранить</Button>
            <Button size="sm" variant="ghost" onClick={() => { setEditing(false); setBody(post.body); setTitle(post.title); setImageText(post.imageText ?? "") }}>Отмена</Button>
          </div>
        </>
      ) : (
        <>
          <div className="text-sm whitespace-pre-wrap break-words" dir="auto">
            {long && !expanded ? `${post.body.slice(0, 420)}…` : post.body}
          </div>
          {long && <button className="text-xs underline text-muted-foreground" onClick={() => setExpanded(!expanded)}>{expanded ? "Свернуть" : "Показать весь текст"}</button>}
          {post.imageText && <div className="text-xs text-muted-foreground">Для картинки: «<span dir="auto">{post.imageText}</span>»</div>}
        </>
      )}

      {post.error && <div className="text-xs text-red-400">Ошибка: {post.error}</div>}
      {post.status === "PUBLISHED" && (
        <div className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
          Опубликовано {post.publishedAt ? israelDateTime.format(new Date(post.publishedAt)) : ""}
          {post.externalUrl && <a href={post.externalUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline">открыть <ExternalLink className="h-3 w-3" /></a>}
        </div>
      )}

      {editable && !editing && (
        <label className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
          Дата публикации (время Израиля):
          <input
            type="datetime-local"
            className="border rounded-lg px-2 py-1 text-sm bg-background text-foreground"
            value={when}
            disabled={pending}
            onChange={(e) => setWhen(e.target.value)}
            onBlur={(e) => schedule(e.target.value)}
          />
        </label>
      )}

      {publishing && (
        <div className="space-y-2 rounded-xl border p-3">
          <p className="text-xs text-muted-foreground">Если вы разместили текст сами (в группе, на доске), отметьте это здесь, чтобы считать результат.</p>
          <input className={field} placeholder="Ссылка на публикацию (по желанию)" value={url} onChange={(e) => setUrl(e.target.value)} />
          {venues.length > 0 && (
            <select className={field} value={venueId} onChange={(e) => setVenueId(e.target.value)} aria-label="Площадка">
              <option value="">Площадка — не выбрана</option>
              {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          )}
          <div className="flex gap-2">
            <Button size="sm" onClick={published} loading={pending}>Отметить опубликованным</Button>
            <Button size="sm" variant="ghost" onClick={() => setPublishing(false)}>Отмена</Button>
          </div>
        </div>
      )}

      {!editing && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={copy}><Copy /> Копировать</Button>
          {editable && <Button size="sm" variant="outline" onClick={() => setEditing(true)}><Pencil /> Изменить</Button>}
          {(status === "DRAFT" || status === "REVIEW") && <Button size="sm" variant="success" onClick={approve} loading={pending}><Check /> Утвердить</Button>}
          {(status === "APPROVED" || status === "SCHEDULED") && !publishing && <Button size="sm" variant="secondary" onClick={() => setPublishing(true)}>Я опубликовала</Button>}
          {editable && (
            <Button size="sm" variant="ghost" onClick={() => start(async () => { const r = await bulkPostAction([post.id], "cancel"); if (!r.success) toast.error(r.error) })}>
              <X /> Отменить
            </Button>
          )}
        </div>
      )}
    </article>
  )
}
