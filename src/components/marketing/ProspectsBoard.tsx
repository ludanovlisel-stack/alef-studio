"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { Copy, ExternalLink, Sparkles, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { addProspect, draftProspectReply, importProspects, updateProspect } from "@/server/actions/marketing"
import { PROSPECT_STATUSES, PROSPECT_STATUS_LABEL, type ProspectStatus } from "@/lib/marketing"
import { fieldClass } from "@/components/ui/input"

export interface ProspectItem {
  id: string
  url: string
  source: string
  postedAt: string | null
  summary: string
  audience: string | null
  fit: number | null
  status: string
  replyDraft: string | null
  note: string | null
  createdAt: string
}

const field = `${fieldClass} py-2.5`
const date = new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Jerusalem", day: "numeric", month: "short", year: "numeric" })
const OPEN: ProspectStatus[] = ["NEW", "FITS", "REPLY_READY", "REPLIED", "ANSWERED", "TRIAL"]

export function ProspectsBoard({ prospects }: { prospects: ProspectItem[] }) {
  const [onlyOpen, setOnlyOpen] = useState(true)
  const shown = onlyOpen ? prospects.filter((p) => OPEN.includes(p.status as ProspectStatus)) : prospects
  return (
    <div className="space-y-5">
      <div className="text-sm text-muted-foreground space-y-1">
        <p>Сюда попадают публичные объявления «ищу преподавателя иврита», которые вы нашли сами (ссылка и текст) или выгрузили таблицей.</p>
        <p>Система не пишет людям сама и не читает закрытые группы: ИИ только готовит черновик ответа, а отвечаете вы.</p>
      </div>
      <AddForm />
      <div className="flex gap-2">
        <button onClick={() => setOnlyOpen(true)} className={`h-9 rounded-full px-4 text-sm font-medium ${onlyOpen ? "lx-btn-sand" : "lx-btn-ghost"}`}>В работе</button>
        <button onClick={() => setOnlyOpen(false)} className={`h-9 rounded-full px-4 text-sm font-medium ${!onlyOpen ? "lx-btn-sand" : "lx-btn-ghost"}`}>Все ({prospects.length})</button>
      </div>
      {shown.length === 0 ? (
        <p className="text-center py-10 text-muted-foreground">Пока пусто.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">{shown.map((p) => <ProspectCard key={p.id} p={p} />)}</div>
      )}
    </div>
  )
}

function AddForm() {
  const [url, setUrl] = useState("")
  const [summary, setSummary] = useState("")
  const [source, setSource] = useState("")
  const [postedAt, setPostedAt] = useState("")
  const [pending, start] = useTransition()

  function add() {
    start(async () => {
      const res = await addProspect({ url, summary, source, postedAt })
      if (res.success) { toast.success(res.message); setUrl(""); setSummary(""); setSource(""); setPostedAt("") }
      else toast.error(res.error)
    })
  }

  function onFile(file: File | undefined) {
    if (!file) return
    if (file.size > 1_000_000) return toast.error("Файл больше 1 МБ")
    start(async () => {
      const res = await importProspects(await file.text())
      if (res.success) toast.success(res.message, { duration: 8000 })
      else toast.error(res.error, { duration: 8000 })
    })
  }

  return (
    <section className="lx-glass lx-rim rounded-2xl p-4 md:p-5 space-y-3">
      <h2 className="font-semibold">Добавить запрос</h2>
      <div className="grid gap-2 sm:grid-cols-3">
        <input className={`${field} sm:col-span-2`} placeholder="Ссылка на объявление (https://…)" value={url} onChange={(e) => setUrl(e.target.value)} />
        <input className={field} type="date" value={postedAt} onChange={(e) => setPostedAt(e.target.value)} aria-label="Дата объявления" />
      </div>
      <input className={field} placeholder="Где найдено (группа, сайт) — по желанию" value={source} onChange={(e) => setSource(e.target.value)} maxLength={120} />
      <textarea className={`${field} min-h-[80px]`} placeholder="Что ищет человек (можно вставить текст объявления)" value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={2000} />
      <div className="flex flex-wrap gap-2 items-center">
        <Button onClick={add} loading={pending}>Добавить</Button>
        <label className="lx-btn-ghost rounded-full h-10 px-5 text-sm font-medium inline-flex items-center gap-2 cursor-pointer">
          <Upload className="h-4 w-4" /> Загрузить таблицу CSV
          <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = "" }} />
        </label>
        <span className="text-xs text-muted-foreground">Столбцы: ссылка, текст, источник, дата. Повторы пропускаются.</span>
      </div>
    </section>
  )
}

function ProspectCard({ p }: { p: ProspectItem }) {
  const [reply, setReply] = useState(p.replyDraft ?? "")
  const [note, setNote] = useState(p.note ?? "")
  const [pending, start] = useTransition()

  function setStatus(status: string) {
    start(async () => {
      const res = await updateProspect(p.id, { status })
      if (!res.success) toast.error(res.error)
    })
  }

  function draft() {
    start(async () => {
      const res = await draftProspectReply(p.id)
      if (res.success && res.data) { setReply(res.data.reply); toast.success("Черновик ответа готов") }
      else if (!res.success) toast.error(res.error)
    })
  }

  async function copy() {
    try { await navigator.clipboard.writeText(reply); toast.success("Скопировано") } catch { toast.error("Не удалось скопировать") }
  }

  return (
    <article className="lx-glass lx-rim rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>{p.source}</span>
        {p.postedAt && <span>· {date.format(new Date(p.postedAt))}</span>}
        {p.fit !== null && <span>· подходит на {p.fit}%</span>}
        {p.audience && <span>· {p.audience}</span>}
        <a href={p.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 underline ml-auto">открыть <ExternalLink className="h-3 w-3" /></a>
      </div>
      <p className="text-sm whitespace-pre-wrap break-words" dir="auto">{p.summary}</p>
      <select className={field} value={p.status} disabled={pending} onChange={(e) => setStatus(e.target.value)} aria-label="Статус">
        {PROSPECT_STATUSES.map((s) => <option key={s} value={s}>{PROSPECT_STATUS_LABEL[s]}</option>)}
      </select>
      <textarea
        className={`${field} min-h-[90px]`}
        placeholder="Черновик ответа — его отправляете вы сами"
        value={reply}
        onChange={(e) => setReply(e.target.value)}
        onBlur={() => reply !== (p.replyDraft ?? "") && start(async () => { await updateProspect(p.id, { replyDraft: reply }) })}
        maxLength={3000}
      />
      <input
        className={field}
        placeholder="Заметка"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onBlur={() => note !== (p.note ?? "") && start(async () => { await updateProspect(p.id, { note }) })}
        maxLength={2000}
      />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={draft} loading={pending}><Sparkles /> Черновик ответа (ИИ)</Button>
        {reply && <Button size="sm" variant="outline" onClick={copy}><Copy /> Копировать</Button>}
        {reply && p.status !== "REPLIED" && <Button size="sm" variant="secondary" onClick={() => setStatus("REPLIED")}>Я ответила</Button>}
      </div>
    </article>
  )
}
