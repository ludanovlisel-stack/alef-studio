"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { Mail, Phone, MessageCircle, Inbox } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { setInquiryNote, setInquiryStage, type InquiryStatusValue } from "@/server/actions/inquiries"
import { israelIso, israelLocalInput } from "@/lib/israel-time"
import { FUNNEL_LABEL, FUNNEL_STAGES, type FunnelStage } from "@/lib/marketing"
import { contactMethodLabel, telegramLink } from "@/lib/inquiry-contact"

export interface InquiryItem {
  id: string
  name: string
  email: string | null
  phone: string | null
  contactMethod: string | null
  message: string | null
  goals: string | null
  status: InquiryStatusValue
  note: string | null
  createdAt: string
  stage: FunnelStage
  source: string | null
  utmCampaign: string | null
  trialAt: string | null
}

const STAGE_CLASS: Record<FunnelStage, string> = {
  NEW: "bg-amber-100 text-amber-800 border-amber-200",
  CONTACTED: "bg-sky-100 text-sky-800 border-sky-200",
  TRIAL_BOOKED: "bg-violet-100 text-violet-800 border-violet-200",
  TRIAL_DONE: "bg-indigo-100 text-indigo-800 border-indigo-200",
  STUDENT: "bg-emerald-100 text-emerald-800 border-emerald-200",
  LOST: "bg-gray-100 text-gray-600 border-gray-200",
}

const FILTERS: Array<{ key: "open" | "all"; label: string }> = [
  { key: "open", label: "Нужно ответить" },
  { key: "all", label: "Все заявки" },
]

const dateFmt = new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Jerusalem", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })

/** Digits of an Israeli or international phone for a WhatsApp link: 05x… becomes 9725x… */
function whatsappNumber(phone: string) {
  const digits = phone.replace(/\D/g, "")
  if (digits.startsWith("0")) return `972${digits.slice(1)}`
  return digits
}

export function InquiryList({ inquiries }: { inquiries: InquiryItem[] }) {
  const [filter, setFilter] = useState<"open" | "all">("open")
  const open = inquiries.filter((i) => i.stage === "NEW")
  const shown = filter === "open" ? open : inquiries

  return (
    <div className="p-6 space-y-6">
      <div className="page-header">
        <div>
          <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Заявки на пробный урок</h1>
          <p className="text-muted-foreground text-small mt-1">
            Заявки из формы «Записаться на занятие» на главной странице сайта. Новые также приходят в Telegram. Этап заявки (связалась, пробное, ученик) отмечайте кнопками внизу карточки.
          </p>
        </div>
      </div>

      <div className="flex gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`ds-press h-11 rounded-full px-4 text-small font-medium ${filter === f.key ? "lx-btn-sand" : "lx-btn-ghost"}`}
          >
            {f.label}
            {f.key === "open" ? ` (${open.length})` : ` (${inquiries.length})`}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Inbox className="h-10 w-10 mx-auto mb-3 opacity-50" />
          {filter === "open" ? "Все заявки разобраны" : "Заявок пока нет"}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {shown.map((i) => <InquiryCard key={i.id} inquiry={i} />)}
        </div>
      )}
    </div>
  )
}

function InquiryCard({ inquiry }: { inquiry: InquiryItem }) {
  const [stage, setStage] = useState<FunnelStage>(inquiry.stage)
  const [trialAt, setTrialAt] = useState(israelLocalInput(inquiry.trialAt))
  const [savedTrial, setSavedTrial] = useState(israelLocalInput(inquiry.trialAt))
  const [note, setNote] = useState(inquiry.note ?? "")
  const [savedNote, setSavedNote] = useState(inquiry.note ?? "")
  const [pending, startTransition] = useTransition()

  function changeStage(next: FunnelStage) {
    const prev = stage
    setStage(next)
    startTransition(async () => {
      const res = await setInquiryStage(inquiry.id, next)
      if (!res.success) { setStage(prev); toast.error(res.error) }
    })
  }

  function saveTrial(value: string) {
    if (value === savedTrial) return
    startTransition(async () => {
      // The field shows Israel time; the browser's own zone may differ, so the offset is added explicitly
      const res = await setInquiryStage(inquiry.id, stage, value ? israelIso(value) : null)
      if (res.success) { setSavedTrial(value); toast.success(value ? "Дата пробного занятия сохранена" : "Дата снята") }
      else toast.error(res.error)
    })
  }

  function saveNote() {
    if (note.trim() === savedNote.trim()) return
    startTransition(async () => {
      const res = await setInquiryNote(inquiry.id, note)
      if (res.success) { setSavedNote(note); toast.success("Заметка сохранена") }
      else toast.error(res.error)
    })
  }

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="font-semibold text-body">{inquiry.name}</div>
            <div className="text-label text-muted-foreground">{dateFmt.format(new Date(inquiry.createdAt))}</div>
          </div>
          <span className={`text-label px-2 py-1 rounded-full border whitespace-nowrap ${STAGE_CLASS[stage]}`}>
            {FUNNEL_LABEL[stage]}
          </span>
        </div>

        <div className="space-y-1 text-small">
          {(inquiry.source || inquiry.utmCampaign) && (
            <div className="text-label text-muted-foreground">Откуда: <b className="text-foreground">{[inquiry.source, inquiry.utmCampaign].filter(Boolean).join(" · ")}</b></div>
          )}
          {contactMethodLabel(inquiry.contactMethod) && (
            <div className="text-label text-muted-foreground">Удобный способ связи: <b className="text-foreground">{contactMethodLabel(inquiry.contactMethod)}</b></div>
          )}
          {inquiry.email && (
            <a href={`mailto:${inquiry.email}`} className="flex items-center gap-2 text-primary hover:underline break-all">
              <Mail className="h-4 w-4 shrink-0" /> {inquiry.email}
            </a>
          )}
          {inquiry.phone && inquiry.contactMethod === "telegram" && telegramLink(inquiry.phone) && (
            <a href={telegramLink(inquiry.phone)!} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-primary hover:underline">
              <MessageCircle className="h-4 w-4 shrink-0" /> Telegram {inquiry.phone}
            </a>
          )}
          {inquiry.phone && !(inquiry.contactMethod === "telegram" && telegramLink(inquiry.phone)) && (
            <div className="flex items-center gap-3 flex-wrap">
              <a href={`tel:${inquiry.phone}`} className="flex items-center gap-2 text-primary hover:underline">
                <Phone className="h-4 w-4 shrink-0" /> {inquiry.phone}
              </a>
              <a
                href={`https://wa.me/${whatsappNumber(inquiry.phone)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-emerald-700 hover:underline"
              >
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </a>
            </div>
          )}
        </div>

        {(inquiry.message || inquiry.goals) && (
          <div className="text-small bg-muted/50 rounded-chip p-3 space-y-1">
            {inquiry.message && <div>{inquiry.message}</div>}
            {inquiry.goals && <div><span className="text-muted-foreground">Цели: </span>{inquiry.goals}</div>}
          </div>
        )}

        <textarea
          className="w-full border rounded-chip px-3 py-2 text-small bg-background min-h-[60px] resize-y"
          placeholder="Ваша заметка: когда связались, о чём договорились…"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onBlur={saveNote}
        />

        <div className="flex flex-wrap gap-2">
          {FUNNEL_STAGES.map((s) => (
            <button
              key={s}
              disabled={pending || s === stage}
              onClick={() => changeStage(s)}
              className={`text-label px-3 py-1.5 rounded-chip border ${s === stage ? STAGE_CLASS[s] + " font-semibold" : "bg-background hover:bg-muted"} disabled:cursor-default`}
            >
              {FUNNEL_LABEL[s]}
            </button>
          ))}
        </div>

        {(stage === "TRIAL_BOOKED" || trialAt) && (
          <label className="flex items-center gap-2 text-label text-muted-foreground flex-wrap">
            Пробное занятие (время Израиля):
            <input
              type="datetime-local"
              className="border rounded-chip px-2 py-1 text-small bg-background text-foreground"
              value={trialAt}
              disabled={pending}
              onChange={(e) => setTrialAt(e.target.value)}
              onBlur={(e) => saveTrial(e.target.value)}
            />
          </label>
        )}
      </CardContent>
    </Card>
  )
}
