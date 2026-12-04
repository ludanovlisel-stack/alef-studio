"use client"

import { useCallback, useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { CalendarPlus, Loader2, Clock, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { SlotList, type SlotDayView, type SlotView } from "@/components/calendar/SlotList"
import { bookLesson, cancelBookedLesson, getMyUpcomingLessons, getStudentBookingSlots } from "@/server/actions/booking"

type Upcoming = Awaited<ReturnType<typeof getMyUpcomingLessons>>[number]

const when = new Intl.DateTimeFormat("ru-RU", { weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })

/** The student's booking block: free times of the teacher, own upcoming lessons with cancelling */
export function BookingPicker() {
  const router = useRouter()
  const [days, setDays] = useState<SlotDayView[] | null>(null)
  const [upcoming, setUpcoming] = useState<Upcoming[]>([])
  const [cancelHours, setCancelHours] = useState(24)
  const [selected, setSelected] = useState<SlotView | null>(null)
  const [pending, startTransition] = useTransition()
  const [localZone, setLocalZone] = useState<string | null>(null)

  const load = useCallback(() => {
    Promise.all([getStudentBookingSlots(), getMyUpcomingLessons()]).then(([slots, mine]) => {
      setDays(slots?.days ?? [])
      if (slots) setCancelHours(slots.cancelHours)
      setUpcoming(mine)
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
      setLocalZone(zone === "Asia/Jerusalem" ? null : zone)
    }).catch(() => setDays([]))
  }, [])

  useEffect(() => { load() }, [load])

  function book() {
    if (!selected) return
    startTransition(async () => {
      const res = await bookLesson(selected.start)
      if (res.success) {
        toast.success(`Вы записаны на ${when.format(new Date(selected.start))}`)
        setSelected(null)
        router.refresh()
      } else toast.error(res.error)
      load()
    })
  }

  function cancel(l: Upcoming) {
    if (!window.confirm(`Отменить урок ${when.format(new Date(l.start))}?`)) return
    startTransition(async () => {
      const res = await cancelBookedLesson(l.id)
      if (res.success) {
        toast.success("Урок отменён")
        router.refresh()
      } else toast.error(res.error)
      load()
    })
  }

  return (
    <div className="space-y-5">
      {upcoming.length > 0 && (
        <section className="bg-card border rounded-xl p-5">
          <h2 className="text-base font-semibold mb-3">Мои ближайшие уроки</h2>
          <ul className="space-y-2">
            {upcoming.map((l) => (
              <li key={l.id} className="flex items-center gap-3 text-sm">
                <Clock className="w-4 h-4 text-primary shrink-0" />
                <span className="flex-1 capitalize">{when.format(new Date(l.start))}</span>
                {l.canCancel ? (
                  <Button size="sm" variant="ghost" onClick={() => cancel(l)} disabled={pending} className="text-muted-foreground hover:text-destructive">
                    <X className="w-4 h-4 mr-1" /> Отменить
                  </Button>
                ) : (
                  <span className="text-xs text-muted-foreground">отмена — через преподавателя</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="bg-card border rounded-xl p-5">
        <div className="flex items-center gap-2 mb-1">
          <CalendarPlus className="w-5 h-5 text-primary" />
          <h2 className="text-base font-semibold">Записаться на урок</h2>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          Выберите свободное время — урок 60 минут. Отменить запись можно не позже чем за {cancelHours} часа.
          {localZone && <> Время показано по вашему часовому поясу.</>}
        </p>

        {days === null ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Загружаю расписание…</div>
        ) : (
          <SlotList days={days} onPick={(s) => setSelected(s)} selected={selected?.start ?? null} />
        )}

        {selected && (
          <div className="sticky bottom-3 mt-4 flex flex-wrap items-center gap-3 p-3 rounded-xl border border-primary/30 bg-background shadow-lg">
            <span className="text-sm flex-1 min-w-[180px]">
              Записаться на <strong className="capitalize">{when.format(new Date(selected.start))}</strong>?
            </span>
            <Button onClick={book} disabled={pending}>
              {pending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Записаться
            </Button>
            <Button variant="outline" onClick={() => setSelected(null)} disabled={pending}>Отмена</Button>
          </div>
        )}
      </section>
    </div>
  )
}
