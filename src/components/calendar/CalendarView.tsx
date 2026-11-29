"use client"

import { useState, useEffect } from "react"
import { toast } from "sonner"
import { ChevronLeft, ChevronRight, Plus, X, Check, Trash2 } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

type Student = { id: string; firstName: string; lastName: string }

type CalendarEvent = {
  id: string
  title: string
  type: string
  status: string
  startAt: string
  endAt: string
  teacherNote: string | null
  student: { firstName: string; lastName: string }
  studentId: string
}

type Props = {
  students: Student[]
  initialYear: number
  initialMonth: number
}

const EVENT_TYPE_LABELS: Record<string, string> = {
  LESSON: "Урок",
  MAKEUP: "Замена",
  TRIAL: "Пробный",
  HOLIDAY: "Выходной",
  OTHER: "Другое",
}

const STATUS_COLORS: Record<string, string> = {
  SCHEDULED: "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300",
  COMPLETED: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
  CANCELLED: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
  RESCHEDULED: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
}

const DAY_NAMES = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]
const MONTH_NAMES = [
  "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
  "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь",
]

function getMonthDays(year: number, month: number) {
  const firstDay = new Date(year, month, 1)
  const lastDay = new Date(year, month + 1, 0)
  // Monday-based week
  const startDow = (firstDay.getDay() + 6) % 7
  const days: (number | null)[] = Array(startDow).fill(null)
  for (let d = 1; d <= lastDay.getDate(); d++) days.push(d)
  while (days.length % 7 !== 0) days.push(null)
  return days
}

function localDateTimeValue(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function CalendarView({ students, initialYear, initialMonth }: Props) {
  const [year, setYear] = useState(initialYear)
  const [month, setMonth] = useState(initialMonth)
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedDay, setSelectedDay] = useState<number | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editEvent, setEditEvent] = useState<CalendarEvent | null>(null)

  // Form state
  const [fTitle, setFTitle] = useState("")
  const [fStudentId, setFStudentId] = useState(students[0]?.id ?? "")
  const [fType, setFType] = useState("LESSON")
  const [fStart, setFStart] = useState("")
  const [fEnd, setFEnd] = useState("")
  const [fNote, setFNote] = useState("")
  const [saving, setSaving] = useState(false)

  async function loadEvents() {
    setLoading(true)
    try {
      const res = await fetch(`/api/events?year=${year}&month=${month}`)
      const data = await res.json()
      setEvents(data.events ?? [])
    } catch {
      toast.error("Ошибка загрузки событий")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadEvents() }, [year, month])

  function prevMonth() {
    if (month === 0) { setYear(y => y - 1); setMonth(11) }
    else setMonth(m => m - 1)
  }

  function nextMonth() {
    if (month === 11) { setYear(y => y + 1); setMonth(0) }
    else setMonth(m => m + 1)
  }

  const days = getMonthDays(year, month)

  function getEventsForDay(day: number) {
    return events.filter((e) => {
      const d = new Date(e.startAt)
      return d.getFullYear() === year && d.getMonth() === month && d.getDate() === day
    })
  }

  function openNewForDay(day: number) {
    setSelectedDay(day)
    setEditEvent(null)
    setFTitle("")
    setFStudentId(students[0]?.id ?? "")
    setFType("LESSON")
    const start = new Date(year, month, day, 10, 0)
    const end = new Date(year, month, day, 11, 0)
    setFStart(localDateTimeValue(start))
    setFEnd(localDateTimeValue(end))
    setFNote("")
    setShowForm(true)
  }

  function openEdit(event: CalendarEvent) {
    setEditEvent(event)
    setFTitle(event.title)
    setFStudentId(event.studentId)
    setFType(event.type)
    setFStart(localDateTimeValue(new Date(event.startAt)))
    setFEnd(localDateTimeValue(new Date(event.endAt)))
    setFNote(event.teacherNote ?? "")
    setShowForm(true)
  }

  async function saveEvent() {
    if (!fTitle.trim() || !fStudentId || !fStart || !fEnd) return toast.error("Заполните обязательные поля")
    setSaving(true)
    try {
      if (editEvent) {
        const res = await fetch(`/api/events/${editEvent.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: fTitle, startAt: fStart, endAt: fEnd, teacherNote: fNote || null }),
        })
        if (!res.ok) throw new Error()
        toast.success("Событие обновлено")
      } else {
        const res = await fetch("/api/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentId: fStudentId, title: fTitle, type: fType, startAt: fStart, endAt: fEnd, teacherNote: fNote || null }),
        })
        if (!res.ok) throw new Error()
        toast.success("Событие создано")
      }
      setShowForm(false)
      await loadEvents()
    } catch {
      toast.error("Ошибка сохранения")
    } finally {
      setSaving(false)
    }
  }

  async function markStatus(event: CalendarEvent, status: string) {
    try {
      await fetch(`/api/events/${event.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      })
      setEvents((prev) => prev.map((e) => e.id === event.id ? { ...e, status } : e))
    } catch {
      toast.error("Ошибка")
    }
  }

  async function deleteEvent(id: string) {
    if (!confirm("Удалить событие?")) return
    try {
      await fetch(`/api/events/${id}`, { method: "DELETE" })
      setEvents((prev) => prev.filter((e) => e.id !== id))
      toast.success("Удалено")
    } catch {
      toast.error("Ошибка")
    }
  }

  const today = new Date()
  const isToday = (day: number) =>
    today.getFullYear() === year && today.getMonth() === month && today.getDate() === day

  const dayEvents = selectedDay ? getEventsForDay(selectedDay) : []

  return (
    <div className="p-6 space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">Календарь</h1>
          <p className="text-muted-foreground text-sm mt-1">Расписание занятий</p>
        </div>
        {students.length > 0 && (
          <button
            onClick={() => openNewForDay(today.getDate())}
            className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            Новое событие
          </button>
        )}
      </div>

      {/* Event form modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <Card className="w-full max-w-md shadow-2xl">
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">{editEvent ? "Редактировать" : "Новое событие"}</h2>
                <button onClick={() => setShowForm(false)}><X className="h-4 w-4 text-muted-foreground" /></button>
              </div>
              <input
                className="w-full border rounded-lg px-3 py-2 text-sm bg-background"
                placeholder="Название *"
                value={fTitle}
                onChange={(e) => setFTitle(e.target.value)}
              />
              {!editEvent && (
                <>
                  <select
                    className="w-full border rounded-lg px-3 py-2 text-sm bg-background"
                    value={fStudentId}
                    onChange={(e) => setFStudentId(e.target.value)}
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>{s.firstName} {s.lastName}</option>
                    ))}
                  </select>
                  <select
                    className="w-full border rounded-lg px-3 py-2 text-sm bg-background"
                    value={fType}
                    onChange={(e) => setFType(e.target.value)}
                  >
                    {Object.entries(EVENT_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </>
              )}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-muted-foreground">Начало *</label>
                  <input
                    type="datetime-local"
                    className="w-full border rounded-lg px-3 py-2 text-sm bg-background"
                    value={fStart}
                    onChange={(e) => setFStart(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Конец *</label>
                  <input
                    type="datetime-local"
                    className="w-full border rounded-lg px-3 py-2 text-sm bg-background"
                    value={fEnd}
                    onChange={(e) => setFEnd(e.target.value)}
                  />
                </div>
              </div>
              <textarea
                className="w-full border rounded-lg px-3 py-2 text-sm bg-background resize-none"
                placeholder="Заметка (необязательно)"
                rows={2}
                value={fNote}
                onChange={(e) => setFNote(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <button onClick={() => setShowForm(false)} className="px-3 py-1.5 text-sm border rounded-lg hover:bg-muted">
                  Отмена
                </button>
                <button
                  onClick={saveEvent}
                  disabled={saving}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded-lg disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                  {saving ? "..." : "Сохранить"}
                </button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar grid */}
        <div className="lg:col-span-2">
          <Card>
            <CardContent className="p-4">
              {/* Nav */}
              <div className="flex items-center justify-between mb-4">
                <button onClick={prevMonth} className="p-1 rounded hover:bg-muted">
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <h2 className="font-semibold">{MONTH_NAMES[month]} {year}</h2>
                <button onClick={nextMonth} className="p-1 rounded hover:bg-muted">
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>

              {/* Day names */}
              <div className="grid grid-cols-7 mb-1">
                {DAY_NAMES.map((d) => (
                  <div key={d} className="text-xs text-muted-foreground text-center py-1 font-medium">{d}</div>
                ))}
              </div>

              {/* Days */}
              <div className="grid grid-cols-7 gap-0.5">
                {days.map((day, i) => {
                  if (!day) return <div key={i} />
                  const dayEvts = getEventsForDay(day)
                  const isSelected = selectedDay === day
                  const isTod = isToday(day)
                  return (
                    <button
                      key={i}
                      onClick={() => setSelectedDay(day === selectedDay ? null : day)}
                      className={`min-h-[52px] p-1 rounded-lg text-sm flex flex-col items-center gap-0.5 transition-colors ${
                        isSelected ? "bg-violet-100 dark:bg-violet-900/40 ring-1 ring-violet-400" :
                        "hover:bg-muted/50"
                      }`}
                    >
                      <span className={`w-6 h-6 flex items-center justify-center rounded-full text-xs font-medium ${
                        isTod ? "bg-violet-600 text-white" : ""
                      }`}>
                        {day}
                      </span>
                      {dayEvts.slice(0, 2).map((e) => (
                        <span key={e.id} className="w-full text-[10px] leading-tight truncate px-1 rounded bg-violet-200 dark:bg-violet-800 text-violet-900 dark:text-violet-100">
                          {e.student.firstName}
                        </span>
                      ))}
                      {dayEvts.length > 2 && (
                        <span className="text-[10px] text-muted-foreground">+{dayEvts.length - 2}</span>
                      )}
                    </button>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Day detail / events list */}
        <div>
          <Card className="h-full">
            <CardContent className="p-4">
              {!selectedDay ? (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  Выберите день для просмотра событий
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">{selectedDay} {MONTH_NAMES[month]}</h3>
                    {students.length > 0 && (
                      <button
                        onClick={() => openNewForDay(selectedDay)}
                        className="flex items-center gap-1 text-xs text-primary hover:underline"
                      >
                        <Plus className="h-3 w-3" /> Добавить
                      </button>
                    )}
                  </div>
                  {dayEvents.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-4">Нет событий</p>
                  ) : (
                    dayEvents.map((event) => (
                      <div key={event.id} className="border rounded-lg p-3 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-medium">{event.title}</p>
                            <p className="text-xs text-muted-foreground">
                              {event.student.firstName} {event.student.lastName}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {new Date(event.startAt).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}
                              {" – "}
                              {new Date(event.endAt).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}
                            </p>
                          </div>
                          <span className={`text-xs px-2 py-0.5 rounded-full whitespace-nowrap ${STATUS_COLORS[event.status]}`}>
                            {event.status === "SCHEDULED" ? "Запланировано" :
                             event.status === "COMPLETED" ? "Завершено" :
                             event.status === "CANCELLED" ? "Отменено" : "Перенесено"}
                          </span>
                        </div>
                        {event.teacherNote && (
                          <p className="text-xs text-muted-foreground">{event.teacherNote}</p>
                        )}
                        <div className="flex gap-1 flex-wrap">
                          {event.status === "SCHEDULED" && (
                            <button
                              onClick={() => markStatus(event, "COMPLETED")}
                              className="text-xs px-2 py-0.5 rounded bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 hover:opacity-80"
                            >
                              Завершить
                            </button>
                          )}
                          {event.status === "SCHEDULED" && (
                            <button
                              onClick={() => markStatus(event, "CANCELLED")}
                              className="text-xs px-2 py-0.5 rounded bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 hover:opacity-80"
                            >
                              Отменить
                            </button>
                          )}
                          <button onClick={() => openEdit(event)} className="text-xs px-2 py-0.5 rounded hover:bg-muted text-muted-foreground">
                            Изменить
                          </button>
                          <button onClick={() => deleteEvent(event.id)} className="text-xs px-2 py-0.5 rounded hover:bg-destructive/10 text-destructive ml-auto">
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* This month all events */}
      <Card>
        <CardContent className="p-4">
          <h3 className="font-semibold mb-3">Все события месяца</h3>
          {loading ? (
            <p className="text-sm text-muted-foreground">Загрузка...</p>
          ) : events.length === 0 ? (
            <p className="text-sm text-muted-foreground">Нет событий в этом месяце</p>
          ) : (
            <div className="space-y-1">
              {events.map((event) => (
                <div
                  key={event.id}
                  className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-muted/30 cursor-pointer"
                  onClick={() => setSelectedDay(new Date(event.startAt).getDate())}
                >
                  <div className="text-xs text-muted-foreground w-14 shrink-0 text-right">
                    {new Date(event.startAt).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{event.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {event.student.firstName} {event.student.lastName} · {" "}
                      {new Date(event.startAt).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}
                    </p>
                  </div>
                  <Badge variant="outline" className="text-xs shrink-0">
                    {EVENT_TYPE_LABELS[event.type]}
                  </Badge>
                  <span className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${STATUS_COLORS[event.status]}`}>
                    {event.status === "SCHEDULED" ? "Запл." :
                     event.status === "COMPLETED" ? "✓" :
                     event.status === "CANCELLED" ? "Отм." : "Пер."}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
