"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { Copy, ExternalLink, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { draftVenueText, markVenuePosted, saveVenue } from "@/server/actions/marketing"
import { VENUE_CATEGORIES, VENUE_COST_LABEL } from "@/lib/marketing"

export interface VenueItem {
  id: string
  name: string
  url: string
  category: string
  language: string | null
  geo: string | null
  rules: string | null
  cost: string
  minDaysApart: number
  lastPostedAt: string | null
  waitDays: number
  leads: number
  adText: string | null
  note: string | null
  active: boolean
}

const field = "w-full border rounded-lg px-3 py-2 text-sm bg-background"
const date = new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Jerusalem", day: "numeric", month: "short" })
const catLabel = (k: string) => VENUE_CATEGORIES.find((c) => c.key === k)?.label ?? k

export function VenuesBoard({ venues }: { venues: VenueItem[] }) {
  const active = venues.filter((v) => v.active)
  const hidden = venues.filter((v) => !v.active)
  const [showHidden, setShowHidden] = useState(false)
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">
        Бесплатные места, где можно рассказать о студии: группы, чаты, доски, каталоги. В группы Facebook публикуете вы сами
        (у Facebook нет разрешённого способа делать это автоматически). Система подскажет, когда снова можно разместиться, и подготовит текст по правилам площадки.
      </p>
      <AddVenue />
      {active.length === 0 ? (
        <p className="text-center py-10 text-muted-foreground">Площадок пока нет. Добавьте первые — например, группы репатриантов вашего города.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">{active.map((v) => <VenueCard key={v.id} v={v} />)}</div>
      )}
      {hidden.length > 0 && (
        <div>
          <button className="text-sm underline text-muted-foreground" onClick={() => setShowHidden(!showHidden)}>
            {showHidden ? "Скрыть" : "Показать"} отключённые ({hidden.length})
          </button>
          {showHidden && <div className="grid gap-4 lg:grid-cols-2 mt-3">{hidden.map((v) => <VenueCard key={v.id} v={v} />)}</div>}
        </div>
      )}
    </div>
  )
}

function AddVenue() {
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ name: "", url: "", category: "facebook_group", geo: "", language: "русский", rules: "", minDaysApart: 14, cost: "UNCONFIRMED" })
  const [pending, start] = useTransition()
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: k === "minDaysApart" ? Number(e.target.value) : e.target.value })

  function add() {
    start(async () => {
      const res = await saveVenue(null, f)
      if (res.success) { toast.success(res.message); setF({ ...f, name: "", url: "", rules: "" }); setOpen(false) }
      else toast.error(res.error)
    })
  }

  if (!open) return <Button onClick={() => setOpen(true)}>Добавить площадку</Button>
  return (
    <section className="lx-glass lx-rim rounded-2xl p-4 md:p-5 space-y-3">
      <h2 className="font-semibold">Новая площадка</h2>
      <div className="grid gap-2 sm:grid-cols-2">
        <input className={field} placeholder="Название" value={f.name} onChange={set("name")} maxLength={160} />
        <input className={field} placeholder="Ссылка (https://…)" value={f.url} onChange={set("url")} />
        <select className={field} value={f.category} onChange={set("category")} aria-label="Тип">
          {VENUE_CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
        <input className={field} placeholder="Город / регион" value={f.geo} onChange={set("geo")} maxLength={80} />
        <input className={field} placeholder="Язык" value={f.language} onChange={set("language")} maxLength={40} />
        <select className={field} value={f.cost} onChange={set("cost")} aria-label="Стоимость">
          {Object.entries(VENUE_COST_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <label className="text-sm flex items-center gap-2">Не чаще чем раз в
          <input className="border rounded-lg px-2 py-1 w-20 bg-background" type="number" min={1} max={365} value={f.minDaysApart} onChange={set("minDaysApart")} /> дн.
        </label>
      </div>
      <textarea className={`${field} min-h-[70px]`} placeholder="Правила площадки о рекламе (скопируйте из описания группы)" value={f.rules} onChange={set("rules")} maxLength={4000} />
      <div className="flex gap-2">
        <Button onClick={add} loading={pending}>Сохранить</Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>Отмена</Button>
      </div>
    </section>
  )
}

function VenueCard({ v }: { v: VenueItem }) {
  const [ad, setAd] = useState(v.adText ?? "")
  const [rules, setRules] = useState(v.rules ?? "")
  const [pending, start] = useTransition()

  function save(input: Parameters<typeof saveVenue>[1], silent = false) {
    start(async () => {
      const res = await saveVenue(v.id, input)
      if (!res.success) toast.error(res.error)
      else if (!silent) toast.success(res.message)
    })
  }

  function posted() {
    start(async () => {
      let res = await markVenuePosted(v.id)
      if (!res.success && res.error.startsWith("По правилам") && confirm(`${res.error} Всё равно отметить?`)) res = await markVenuePosted(v.id, true)
      if (res.success) toast.success(res.message)
      else if (!res.error.startsWith("По правилам")) toast.error(res.error)
    })
  }

  function draft() {
    start(async () => {
      const res = await draftVenueText(v.id)
      if (res.success && res.data) { setAd(res.data.text); toast.success("Текст готов") }
      else if (!res.success) toast.error(res.error)
    })
  }

  async function copy() {
    try { await navigator.clipboard.writeText(ad); toast.success("Скопировано") } catch { toast.error("Не удалось скопировать") }
  }

  return (
    <article className={`lx-glass lx-rim rounded-2xl p-4 space-y-3 ${v.active ? "" : "opacity-60"}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold break-words">{v.name}</h3>
          <div className="text-xs text-muted-foreground">
            {catLabel(v.category)}{v.geo ? ` · ${v.geo}` : ""}{v.language ? ` · ${v.language}` : ""} · {VENUE_COST_LABEL[v.cost] ?? v.cost}
          </div>
        </div>
        <a href={v.url} target="_blank" rel="noopener noreferrer" className="text-xs inline-flex items-center gap-1 underline shrink-0">открыть <ExternalLink className="h-3 w-3" /></a>
      </div>
      <div className="text-xs">
        {v.lastPostedAt ? <>Последняя публикация: {date.format(new Date(v.lastPostedAt))}. </> : <>Ещё не размещались. </>}
        {v.waitDays > 0 ? <span className="text-amber-400">Следующая — через {v.waitDays} дн.</span> : <span className="text-emerald-400">Можно размещаться.</span>}
        {" "}(не чаще раза в {v.minDaysApart} дн.)
      </div>
      {v.cost === "PAID" && <div className="text-xs text-red-400">Платная площадка: при нулевом бюджете не используем.</div>}
      <textarea
        className={`${field} min-h-[60px]`}
        placeholder="Правила площадки о рекламе"
        value={rules}
        onChange={(e) => setRules(e.target.value)}
        onBlur={() => rules !== (v.rules ?? "") && save({ rules }, true)}
        maxLength={4000}
      />
      <textarea
        className={`${field} min-h-[110px]`}
        placeholder="Текст объявления для этой площадки"
        value={ad}
        onChange={(e) => setAd(e.target.value)}
        onBlur={() => ad !== (v.adText ?? "") && save({ adText: ad }, true)}
        maxLength={4000}
        dir="auto"
      />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={draft} loading={pending}><Sparkles /> Текст по правилам (ИИ)</Button>
        {ad && <Button size="sm" variant="outline" onClick={copy}><Copy /> Копировать</Button>}
        {v.active && v.cost !== "PAID" && <Button size="sm" variant="secondary" onClick={posted} disabled={pending}>Я разместила</Button>}
        <Button size="sm" variant="ghost" onClick={() => save({ active: !v.active })} disabled={pending}>{v.active ? "Отключить" : "Включить"}</Button>
      </div>
    </article>
  )
}
