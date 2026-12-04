"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { CalendarCheck, CalendarX, Plus, Trash2, Loader2, Eye, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  saveAvailability, googleCalendarConnectUrl, disconnectGoogleCalendar, previewTeacherSlots,
} from "@/server/actions/booking"
import { SlotList, type SlotDayView } from "@/components/calendar/SlotList"

type Window = { weekday: number; startMinute: number; endMinute: number }

interface Props {
  windows: Window[]
  google: { email: string | null; isActive: boolean; lastError: string | null } | null
  notice?: string
}

// Sunday first, as in Israel; weekday numbers are JavaScript's (0 = Sunday)
const DAYS = [
  { n: 0, label: "Воскресенье" }, { n: 1, label: "Понедельник" }, { n: 2, label: "Вторник" }, { n: 3, label: "Среда" },
  { n: 4, label: "Четверг" }, { n: 5, label: "Пятница" }, { n: 6, label: "Суббота" },
]

const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`
const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number)
  return (h || 0) * 60 + (m || 0)
}

const NOTICES: Record<string, { ok: boolean; text: string }> = {
  connected: { ok: true, text: "Google Календарь подключён. Ученики увидят ваше занятое время, а их записи появятся в вашем календаре." },
  denied: { ok: false, text: "Google Календарь не подключён: доступ не был выдан." },
  no_access: { ok: false, text: "Google не дал доступ к календарю. Нажмите «Подключить» ещё раз и отметьте галочки доступа к календарю." },
  failed: { ok: false, text: "Не получилось подключить Google Календарь. Попробуйте ещё раз." },
}

export function BookingSettings({ windows: initial, google, notice }: Props) {
  const [windows, setWindows] = useState<Window[]>(initial)
  const [dirty, setDirty] = useState(false)
  const [pending, startTransition] = useTransition()
  const [connecting, setConnecting] = useState(false)
  const [preview, setPreview] = useState<SlotDayView[] | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const banner = notice ? NOTICES[notice] : undefined

  function update(next: Window[]) {
    setWindows(next)
    setDirty(true)
  }

  function addWindow(weekday: number) {
    const last = windows.filter((w) => w.weekday === weekday).sort((a, b) => b.endMinute - a.endMinute)[0]
    const start = last ? Math.min(last.endMinute + 60, 22 * 60) : 16 * 60
    update([...windows, { weekday, startMinute: start, endMinute: Math.min(start + 3 * 60, 24 * 60) }])
  }

  function change(i: number, field: "startMinute" | "endMinute", value: string) {
    update(windows.map((w, j) => (j === i ? { ...w, [field]: toMinutes(value) } : w)))
  }

  function save() {
    const short = windows.find((w) => w.endMinute - w.startMinute < 60)
    if (short) {
      toast.error("Каждый промежуток должен быть не короче 60 минут")
      return
    }
    startTransition(async () => {
      const res = await saveAvailability(windows)
      if (res.success) {
        setDirty(false)
        setPreview(null)
        toast.success("Свободное время сохранено")
      } else toast.error(res.error)
    })
  }

  async function connect() {
    setConnecting(true)
    const url = await googleCalendarConnectUrl()
    if (url) window.location.href = url
    else {
      setConnecting(false)
      toast.error("Нет доступа")
    }
  }

  function disconnect() {
    startTransition(async () => {
      const res = await disconnectGoogleCalendar()
      if (res.success) toast.success("Google Календарь отключён")
    })
  }

  async function showPreview() {
    setPreviewLoading(true)
    const res = await previewTeacherSlots()
    setPreview(res?.days ?? [])
    setPreviewLoading(false)
  }

  return (
    <section className="bg-card border border-border rounded-xl p-5 space-y-5">
      <div>
        <h2 className="text-base font-semibold">Запись учеников на уроки</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Укажите, когда вы готовы вести уроки. Ученики увидят в эти часы свободные окна и «занято» — без подробностей о ваших делах.
          Урок длится 60 минут, записаться можно на 3 недели вперёд и не позже чем за 12 часов, отменить — не позже чем за 24 часа.
        </p>
      </div>

      {banner && (
        <div className={`text-sm rounded-lg p-3 ${banner.ok ? "bg-green-50 text-green-800 border border-green-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
          {banner.text}
        </div>
      )}

      {/* Google Calendar */}
      <div className="rounded-lg border border-border p-4 flex flex-wrap items-center gap-3">
        {google?.isActive ? (
          <>
            <CalendarCheck className="w-5 h-5 text-green-600 shrink-0" />
            <div className="flex-1 min-w-0 text-sm">
              <p className="font-medium">Google Календарь подключён</p>
              {google.email && <p className="text-muted-foreground truncate">{google.email}</p>}
              {google.lastError && (
                <p className="text-red-700 flex items-center gap-1 mt-1"><AlertCircle className="w-3.5 h-3.5" />{google.lastError}</p>
              )}
            </div>
            <Button variant="outline" size="sm" onClick={disconnect} disabled={pending}>Отключить</Button>
          </>
        ) : (
          <>
            <CalendarX className="w-5 h-5 text-muted-foreground shrink-0" />
            <div className="flex-1 min-w-0 text-sm">
              <p className="font-medium">{google ? "Доступ к Google Календарю истёк" : "Google Календарь не подключён"}</p>
              <p className="text-muted-foreground">
                После подключения занятое время из вашего календаря скроется от записи, а уроки учеников появятся в нём сами.
              </p>
            </div>
            <Button size="sm" onClick={connect} disabled={connecting}>
              {connecting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {google ? "Подключить заново" : "Подключить Google Календарь"}
            </Button>
          </>
        )}
      </div>

      {/* Weekly hours */}
      <div className="space-y-2">
        <p className="text-sm font-medium">Когда можно записаться (время Израиля)</p>
        {DAYS.map((day) => {
          const items = windows.map((w, i) => ({ w, i })).filter(({ w }) => w.weekday === day.n)
          return (
            <div key={day.n} className="flex flex-wrap items-start gap-x-3 gap-y-2 py-2 border-b border-border last:border-0">
              <span className="w-28 text-sm pt-1.5 shrink-0">{day.label}</span>
              <div className="flex-1 min-w-[200px] space-y-2">
                {items.length === 0 && <p className="text-sm text-muted-foreground pt-1.5">не работаю</p>}
                {items.map(({ w, i }) => (
                  <div key={i} className="flex items-center gap-2">
                    <input type="time" step={900} value={toTime(w.startMinute)} onChange={(e) => change(i, "startMinute", e.target.value)}
                      className="h-9 px-2 rounded-lg border border-line bg-surface text-sm" aria-label="С" />
                    <span className="text-muted-foreground">—</span>
                    <input type="time" step={900} value={toTime(w.endMinute === 24 * 60 ? 24 * 60 - 1 : w.endMinute)} onChange={(e) => change(i, "endMinute", e.target.value)}
                      className="h-9 px-2 rounded-lg border border-line bg-surface text-sm" aria-label="До" />
                    <button type="button" onClick={() => update(windows.filter((_, j) => j !== i))}
                      className="p-1.5 rounded text-muted-foreground hover:text-destructive" title="Убрать" aria-label="Убрать промежуток">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
              <Button type="button" size="sm" variant="ghost" onClick={() => addWindow(day.n)} className="shrink-0">
                <Plus className="w-4 h-4 mr-1" /> время
              </Button>
            </div>
          )
        })}
        <div className="flex flex-wrap gap-2 pt-2">
          <Button onClick={save} disabled={pending || !dirty}>
            {pending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Сохранить время
          </Button>
          <Button variant="outline" onClick={showPreview} disabled={previewLoading || dirty}>
            {previewLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Eye className="w-4 h-4 mr-2" />}
            Как это видят ученики
          </Button>
        </div>
      </div>

      {preview && (
        <div className="border-t border-border pt-4">
          <p className="text-sm font-medium mb-2">Так выглядит запись у ученика:</p>
          <SlotList days={preview} />
        </div>
      )}
    </section>
  )
}
