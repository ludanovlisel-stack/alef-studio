"use client"

import { useMemo, useState, useTransition } from "react"
import { toast } from "sonner"
import { CalendarClock, Copy, Download, ExternalLink, Image as ImageIcon, ListChecks, Sparkles, Ban, Undo2, CheckCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  draftVenueText, markVenuePosted, postponeVenue, saveVenue, setVenueExcluded, updateVenueRules,
} from "@/server/actions/marketing"
import { VENUE_CATEGORIES, hasHebrew } from "@/lib/marketing"
import { VENUE_STATE_LABEL, WEEKDAY_LABEL, type VenueState } from "@/lib/marketing-venues"
import { israelDateTime } from "@/lib/israel-time"
import { fieldClass } from "@/components/ui/input"

export interface VenueItem {
  id: string
  name: string
  url: string
  postUrl: string | null
  category: string
  audience: string | null
  language: string | null
  geo: string | null
  cost: string
  rules: string | null
  rulesSource: string | null
  rulesStatus: string
  rulesCheckedAt: string | null
  minDaysApart: number | null
  allowedWeekdays: number[]
  oneTime: boolean
  linksAllowed: boolean | null
  adsAllowed: boolean | null
  needsApproval: boolean | null
  lastPostedAt: string | null
  nextAt: string | null
  postponedUntil: string | null
  state: VenueState
  leads: number
  priority: number
  adText: string | null
  note: string | null
  active: boolean
  excludedReason: string | null
  link: string
  linkStatus: string | null
  discoveredFrom: string | null
}

const field = `${fieldClass} py-2.5`
const day = new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Jerusalem", day: "numeric", month: "long", year: "numeric" })
const catLabel = (k: string) => VENUE_CATEGORIES.find((c) => c.key === k)?.label ?? k
const yesNo = (v: boolean | null) => (v === true ? "да" : v === false ? "нет" : "не указано")
const COST: Record<string, string> = { FREE: "подтверждено", UNCONFIRMED: "не подтверждено", PAID: "платно — не используем" }
const PRIORITY: Record<number, string> = { 1: "высокий", 2: "средний", 3: "низкий" }

const STATE_CLASS: Record<VenueState, string> = {
  ready: "bg-emerald-100 text-emerald-800 border-emerald-200",
  wait: "bg-sky-100 text-sky-800 border-sky-200",
  needs_check: "bg-amber-100 text-amber-800 border-amber-200",
  unknown_freq: "bg-amber-100 text-amber-800 border-amber-200",
  postponed: "bg-gray-100 text-gray-700 border-gray-200",
  placed: "bg-violet-100 text-violet-800 border-violet-200",
  paid: "bg-red-100 text-red-800 border-red-200",
  excluded: "bg-gray-100 text-gray-500 border-gray-200",
}

const FILTERS: Array<{ key: string; label: string; test: (v: VenueItem) => boolean }> = [
  { key: "work", label: "В работе", test: (v) => v.active },
  { key: "ready", label: "Можно размещать", test: (v) => v.state === "ready" },
  { key: "check", label: "Требуется проверка", test: (v) => v.state === "needs_check" || v.state === "unknown_freq" },
  { key: "excluded", label: "Исключённые", test: (v) => !v.active },
]

function frequency(v: VenueItem) {
  if (v.oneTime) return "разово (профиль или анкета — потом только обновлять)"
  const parts: string[] = []
  if (v.minDaysApart) parts.push(`не чаще раза в ${v.minDaysApart} дн.`)
  if (v.allowedWeekdays.length) parts.push(`только: ${v.allowedWeekdays.map((d) => WEEKDAY_LABEL[d]).join(", ")}`)
  return parts.length ? parts.join("; ") : "правила площадки частоту не называют"
}

async function copyText(t: string) {
  try { await navigator.clipboard.writeText(t); toast.success("Скопировано") } catch { toast.error("Не удалось скопировать") }
}

export function VenuesBoard({ venues, queue }: { venues: VenueItem[]; queue: { post: string[]; check: string[] } }) {
  const [filter, setFilter] = useState("work")
  const shown = useMemo(() => venues.filter(FILTERS.find((f) => f.key === filter)!.test), [venues, filter])
  const byId = new Map(venues.map((v) => [v.id, v]))

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">
        Бесплатные места, где можно рассказать о студии. Размещаете вы сами: система не публикует в чужих группах и чатах.
        Она считает, когда снова можно разместиться (только по проверенным правилам площадки), готовит текст и картинку и каждый день собирает очередь.
      </p>

      <section className="lx-glass lx-rim rounded-2xl p-4 md:p-5 space-y-3">
        <h2 className="font-semibold flex items-center gap-2"><ListChecks className="h-4 w-4" /> Очередь на сегодня</h2>
        {queue.post.length === 0 && queue.check.length === 0 && <p className="text-sm text-muted-foreground">На сегодня ничего не нужно.</p>}
        {queue.post.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-sm text-muted-foreground">Разместить ({queue.post.length}):</div>
            <ol className="list-decimal ms-5 space-y-1 text-sm">
              {queue.post.map((id) => { const v = byId.get(id)!; return <li key={id}><a href={`#venue-${id}`} className="underline">{v.name}</a>{v.geo ? ` · ${v.geo}` : ""}</li> })}
            </ol>
          </div>
        )}
        {queue.check.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-sm text-muted-foreground">Проверить правила ({queue.check.length}) — откройте площадку, найдите правила о рекламе и внесите их кнопкой «Обновить правила»:</div>
            <ol className="list-decimal ms-5 space-y-1 text-sm">
              {queue.check.map((id) => { const v = byId.get(id)!; return <li key={id}><a href={`#venue-${id}`} className="underline">{v.name}</a></li> })}
            </ol>
          </div>
        )}
      </section>

      <AddVenue />

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f.key} onClick={() => setFilter(f.key)} className={`h-9 rounded-full px-4 text-sm font-medium ${filter === f.key ? "lx-btn-sand" : "lx-btn-ghost"}`}>
            {f.label} ({venues.filter(f.test).length})
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="text-center py-10 text-muted-foreground">Здесь пока пусто.</p>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">{shown.map((v) => <VenueCard key={v.id} v={v} />)}</div>
      )}
    </div>
  )
}

function AddVenue() {
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ name: "", url: "", postUrl: "", category: "facebook_group", geo: "", language: "русский", audience: "", cost: "UNCONFIRMED", priority: 2 })
  const [pending, start] = useTransition()
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: k === "priority" ? Number(e.target.value) : e.target.value })

  function add() {
    start(async () => {
      const res = await saveVenue(null, f)
      if (res.success) { toast.success(res.message, { duration: 7000 }); setF({ ...f, name: "", url: "", postUrl: "", audience: "" }); setOpen(false) }
      else toast.error(res.error)
    })
  }

  if (!open) return <Button variant="outline" onClick={() => setOpen(true)}>Добавить площадку</Button>
  return (
    <section className="lx-glass lx-rim rounded-2xl p-4 md:p-5 space-y-3">
      <h2 className="font-semibold">Новая площадка</h2>
      <div className="grid gap-2 sm:grid-cols-2">
        <input className={field} placeholder="Название" value={f.name} onChange={set("name")} maxLength={160} />
        <input className={field} placeholder="Ссылка на площадку (https://…)" value={f.url} onChange={set("url")} />
        <input className={field} placeholder="Ссылка, где подать объявление (если другая)" value={f.postUrl} onChange={set("postUrl")} />
        <select className={field} value={f.category} onChange={set("category")} aria-label="Тип">
          {VENUE_CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
        <input className={field} placeholder="Аудитория (репатрианты, родители…)" value={f.audience} onChange={set("audience")} maxLength={160} />
        <input className={field} placeholder="Город / регион" value={f.geo} onChange={set("geo")} maxLength={80} />
        <input className={field} placeholder="Язык" value={f.language} onChange={set("language")} maxLength={40} />
        <select className={field} value={f.priority} onChange={set("priority")} aria-label="Приоритет">
          {[1, 2, 3].map((p) => <option key={p} value={p}>Приоритет: {PRIORITY[p]}</option>)}
        </select>
      </div>
      <p className="text-xs text-muted-foreground">Правила и частоту внесёте после проверки («Обновить правила»). До этого у площадки статус «Требуется проверка».</p>
      <div className="flex gap-2">
        <Button onClick={add} loading={pending}>Сохранить</Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>Отмена</Button>
      </div>
    </section>
  )
}

function VenueCard({ v }: { v: VenueItem }) {
  const [ad, setAd] = useState(v.adText ?? "")
  const [savedAd, setSavedAd] = useState(v.adText ?? "")
  const [rulesOpen, setRulesOpen] = useState(false)
  const [showImage, setShowImage] = useState(false)
  const [pending, start] = useTransition()
  const imageUrl = `/api/marketing/venue-image?v=${v.id}`

  const run = (fn: () => Promise<{ success: boolean; error?: string; message?: string }>) =>
    start(async () => {
      const res = await fn()
      if (res.success) { if (res.message) toast.success(res.message, { duration: 7000 }) }
      else toast.error(res.error, { duration: 8000 })
    })

  function posted() {
    start(async () => {
      let res = await markVenuePosted(v.id)
      if (!res.success && res.error.startsWith("По правилам") && confirm(`${res.error} Всё равно отметить?`)) res = await markVenuePosted(v.id, true)
      if (res.success) toast.success(res.message, { duration: 8000 })
      else if (!res.error.startsWith("По правилам")) toast.error(res.error)
    })
  }

  function newVariant() {
    if (ad !== savedAd && !confirm("Текущий текст не сохранён и будет заменён. Продолжить?")) return
    start(async () => {
      const res = await draftVenueText(v.id)
      if (res.success && res.data) { setAd(res.data.text); setSavedAd(res.data.text); toast.success(res.message, { duration: 7000 }) }
      else if (!res.success) toast.error(res.error, { duration: 8000 })
    })
  }

  function saveAd() {
    if (ad === savedAd) return
    start(async () => {
      const res = await saveVenue(v.id, { adText: ad })
      if (res.success) setSavedAd(ad)
      else toast.error(res.error)
    })
  }

  function exclude() {
    const reason = prompt("Почему исключаем площадку? (необязательно)", "")
    if (reason === null) return
    run(() => setVenueExcluded(v.id, true, reason))
  }

  return (
    <article id={`venue-${v.id}`} className={`lx-glass lx-rim rounded-2xl p-4 space-y-3 scroll-mt-24 ${v.active ? "" : "opacity-70"}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs mb-1">
            <span className={`px-2 py-0.5 rounded-full border ${STATE_CLASS[v.state]}`}>{VENUE_STATE_LABEL[v.state]}</span>
            {v.linkStatus === "BROKEN" && <span className="px-2 py-0.5 rounded-full border bg-red-100 text-red-800 border-red-200">Ссылка не открывается</span>}
            {v.discoveredFrom && <span className="text-muted-foreground">найдена автоматически</span>}
          </div>
          <h3 className="font-semibold break-words">{v.name}</h3>
        </div>
        <select
          className="border rounded-lg px-2 py-1 text-xs bg-background shrink-0"
          value={v.priority}
          disabled={pending}
          onChange={(e) => run(() => saveVenue(v.id, { priority: Number(e.target.value) }))}
          aria-label="Приоритет"
        >
          {[1, 2, 3].map((p) => <option key={p} value={p}>{PRIORITY[p]}</option>)}
        </select>
      </div>

      <dl className="grid grid-cols-[minmax(0,11rem)_1fr] gap-x-3 gap-y-1 text-xs">
        <dt className="text-muted-foreground">Ссылка</dt><dd className="break-all"><a href={v.url} target="_blank" rel="noopener noreferrer" className="underline">{v.url}</a></dd>
        {v.postUrl && <><dt className="text-muted-foreground">Где подать</dt><dd className="break-all"><a href={v.postUrl} target="_blank" rel="noopener noreferrer" className="underline">{v.postUrl}</a></dd></>}
        <dt className="text-muted-foreground">Тип</dt><dd>{catLabel(v.category)}</dd>
        <dt className="text-muted-foreground">Аудитория</dt><dd>{v.audience ?? "не указано"}</dd>
        <dt className="text-muted-foreground">Язык</dt><dd>{v.language ?? "не указано"}</dd>
        <dt className="text-muted-foreground">География</dt><dd>{v.geo ?? "не указано"}</dd>
        <dt className="text-muted-foreground">Бесплатность</dt><dd>{COST[v.cost] ?? v.cost}</dd>
        <dt className="text-muted-foreground">Частота</dt><dd>{frequency(v)}</dd>
        <dt className="text-muted-foreground">Внешние ссылки</dt><dd>{yesNo(v.linksAllowed)}</dd>
        <dt className="text-muted-foreground">Коммерческая реклама</dt><dd>{yesNo(v.adsAllowed)}</dd>
        <dt className="text-muted-foreground">Согласование с админом</dt><dd>{v.needsApproval === true ? "нужно" : v.needsApproval === false ? "не нужно" : "не указано"}</dd>
        <dt className="text-muted-foreground">Правила проверены</dt><dd>{v.rulesCheckedAt ? day.format(new Date(v.rulesCheckedAt)) : "нет"}{v.rulesStatus === "CONFIRMED" ? " · подтверждены" : ""}</dd>
        <dt className="text-muted-foreground">Последняя публикация</dt><dd>{v.lastPostedAt ? israelDateTime.format(new Date(v.lastPostedAt)) : "не было"}</dd>
        <dt className="text-muted-foreground">Следующая дата</dt>
        <dd>{v.state === "ready" ? "можно сейчас" : v.nextAt ? israelDateTime.format(new Date(v.nextAt)) : v.state === "placed" ? "не нужна (профиль размещён)" : "неизвестна — требуется проверка правил"}{v.postponedUntil ? ` (отложено до ${israelDateTime.format(new Date(v.postponedUntil))})` : ""}</dd>
        <dt className="text-muted-foreground">Заявок с площадки</dt><dd>{v.leads}</dd>
        {!v.active && v.excludedReason && <><dt className="text-muted-foreground">Исключена</dt><dd>{v.excludedReason}</dd></>}
      </dl>

      {v.rules && (
        <details className="text-xs">
          <summary className="cursor-pointer text-muted-foreground">Правила публикации{v.rulesSource ? " (источник)" : ""}</summary>
          <p className="mt-1 whitespace-pre-wrap break-words" dir="auto">{v.rules}</p>
          {v.rulesSource && <p className="mt-1 text-muted-foreground break-all">Источник: {v.rulesSource}</p>}
        </details>
      )}
      {v.note && <p className="text-xs text-muted-foreground whitespace-pre-wrap">{v.note}</p>}

      {rulesOpen && <RulesForm v={v} onDone={() => setRulesOpen(false)} />}

      <div className="space-y-1">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          Текст объявления
          {hasHebrew(ad) && <span className="px-2 py-0.5 rounded-full border bg-amber-100 text-amber-800 border-amber-200">Проверьте иврит</span>}
        </div>
        <textarea className={`${field} min-h-[150px]`} placeholder="Текст появится после «Создать новый вариант текста»" value={ad} onChange={(e) => setAd(e.target.value)} onBlur={saveAd} maxLength={4000} dir="auto" />
        {v.linksAllowed !== false && <p className="text-[11px] text-muted-foreground break-all">Ссылка с меткой площадки (по ней считаются заявки): {v.link}</p>}
      </div>

      {showImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt="Рекламная картинка" className="w-full max-w-xs rounded-xl border" />
      )}

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" asChild><a href={v.postUrl ?? v.url} target="_blank" rel="noopener noreferrer"><ExternalLink /> Открыть площадку</a></Button>
        <Button size="sm" variant="outline" onClick={() => copyText(ad)} disabled={!ad}><Copy /> Скопировать объявление</Button>
        <Button size="sm" variant="outline" onClick={() => setShowImage(!showImage)}><ImageIcon /> {showImage ? "Скрыть картинку" : "Картинка"}</Button>
        <Button size="sm" variant="outline" asChild><a href={`${imageUrl}&download=1`} download><Download /> Скачать изображение</a></Button>
        <Button size="sm" variant="outline" onClick={newVariant} loading={pending}><Sparkles /> Создать новый вариант текста</Button>
        {v.active && v.cost !== "PAID" && <Button size="sm" variant="secondary" onClick={posted} disabled={pending}><CheckCheck /> Отметить как опубликованное</Button>}
        <Button size="sm" variant="outline" onClick={() => setRulesOpen(!rulesOpen)}>Обновить правила</Button>
        {v.active && (
          <select
            className="h-8 rounded-full border px-3 text-xs bg-background"
            value=""
            disabled={pending}
            onChange={(e) => e.target.value && run(() => postponeVenue(v.id, Number(e.target.value)))}
            aria-label="Отложить"
          >
            <option value="">Отложить…</option>
            {[1, 3, 7, 14, 30].map((d) => <option key={d} value={d}>на {d} дн.</option>)}
          </select>
        )}
        {v.active
          ? <Button size="sm" variant="ghost" onClick={exclude} disabled={pending}><Ban /> Исключить площадку</Button>
          : <Button size="sm" variant="ghost" onClick={() => run(() => setVenueExcluded(v.id, false))} disabled={pending}><Undo2 /> Вернуть в работу</Button>}
      </div>
    </article>
  )
}

function triValue(v: boolean | null) { return v === true ? "yes" : v === false ? "no" : "" }
function triParse(s: string) { return s === "yes" ? true : s === "no" ? false : null }

function RulesForm({ v, onDone }: { v: VenueItem; onDone: () => void }) {
  const [rules, setRules] = useState(v.rules ?? "")
  const [source, setSource] = useState(v.rulesSource ?? "")
  const [freq, setFreq] = useState(v.minDaysApart ? String(v.minDaysApart) : "")
  const [days, setDays] = useState<number[]>(v.allowedWeekdays)
  const [oneTime, setOneTime] = useState(v.oneTime)
  const [links, setLinks] = useState(triValue(v.linksAllowed))
  const [ads, setAds] = useState(triValue(v.adsAllowed))
  const [approval, setApproval] = useState(triValue(v.needsApproval))
  const [cost, setCost] = useState(v.cost)
  const [confirmed, setConfirmed] = useState(v.rulesStatus === "CONFIRMED")
  const [pending, start] = useTransition()

  function save() {
    if (confirmed && !oneTime && !freq && days.length === 0 && !confirm("Частота в правилах не указана. После публикации следующую дату система не посчитает. Сохранить так?")) return
    start(async () => {
      const res = await updateVenueRules(v.id, {
        rules, rulesSource: source, minDaysApart: freq ? Number(freq) : null, allowedWeekdays: days, oneTime,
        linksAllowed: triParse(links), adsAllowed: triParse(ads), needsApproval: triParse(approval), cost, confirmed,
      })
      if (res.success) { toast.success(res.message); onDone() }
      else toast.error(res.error)
    })
  }

  const tri = (label: string, value: string, set: (s: string) => void) => (
    <label className="text-xs space-y-1 block">{label}
      <select className={field} value={value} onChange={(e) => set(e.target.value)}>
        <option value="">не указано</option><option value="yes">да</option><option value="no">нет</option>
      </select>
    </label>
  )

  return (
    <div className="rounded-xl border p-3 space-y-2">
      <p className="text-xs text-muted-foreground">Вносите только то, что написано на самой площадке (описание, закреплённое сообщение, правила сайта). Чего там нет — оставьте «не указано».</p>
      <textarea className={`${field} min-h-[80px]`} placeholder="Правила о рекламе и объявлениях (можно скопировать)" value={rules} onChange={(e) => setRules(e.target.value)} maxLength={4000} dir="auto" />
      <input className={field} placeholder="Где прочитаны правила (ссылка или «описание группы»)" value={source} onChange={(e) => setSource(e.target.value)} maxLength={300} />
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="text-xs space-y-1 block">Не чаще чем раз в N дней (пусто — правила не называют)
          <input className={field} inputMode="numeric" value={freq} onChange={(e) => setFreq(e.target.value.replace(/\D/g, ""))} />
        </label>
        <label className="text-xs space-y-1 block">Бесплатность
          <select className={field} value={cost} onChange={(e) => setCost(e.target.value)}>
            <option value="FREE">подтверждена</option><option value="UNCONFIRMED">не подтверждена</option><option value="PAID">платно</option>
          </select>
        </label>
        {tri("Внешние ссылки разрешены", links, setLinks)}
        {tri("Коммерческая реклама разрешена", ads, setAds)}
        {tri("Нужно согласование с админом", approval, setApproval)}
      </div>
      <div className="text-xs space-y-1">
        <div>Только в эти дни (если правила так говорят):</div>
        <div className="flex flex-wrap gap-3">
          {WEEKDAY_LABEL.map((d, i) => (
            <label key={d} className="flex items-center gap-1">
              <input type="checkbox" checked={days.includes(i)} onChange={(e) => setDays(e.target.checked ? [...days, i] : days.filter((x) => x !== i))} /> {d}
            </label>
          ))}
        </div>
      </div>
      <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={oneTime} onChange={(e) => setOneTime(e.target.checked)} /> Это профиль или анкета: размещается один раз, потом только обновляется</label>
      <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> Я прочитала правила на самой площадке — подтверждаю</label>
      <div className="flex gap-2">
        <Button size="sm" onClick={save} loading={pending}><CalendarClock /> Сохранить правила</Button>
        <Button size="sm" variant="ghost" onClick={onDone}>Отмена</Button>
      </div>
    </div>
  )
}
