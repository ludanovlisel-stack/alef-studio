"use client"

import { cn } from "@/lib/utils"

export interface SlotView { start: string; end: string; status: "free" | "busy" | "mine" }
export interface SlotDayView { date: string; slots: SlotView[] }

const dayLabel = new Intl.DateTimeFormat("ru-RU", { weekday: "long", day: "numeric", month: "long" })
const timeLabel = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" })
const pad = (n: number) => String(n).padStart(2, "0")
/** The viewer's own calendar day as YYYY-MM-DD */
export const localDayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export interface LocalSlotDay { key: string; first: Date; slots: SlotView[]; free: number }

/** Slots regrouped by the viewer's own calendar day, in time order */
export function groupSlotsByLocalDay(days: SlotDayView[]): LocalSlotDay[] {
  const groups = new Map<string, LocalSlotDay>()
  for (const s of days.flatMap((d) => d.slots)) {
    const d = new Date(s.start)
    const key = localDayKey(d)
    if (!groups.has(key)) groups.set(key, { key, first: d, slots: [], free: 0 })
    const g = groups.get(key)!
    g.slots.push(s)
    if (s.status === "free") g.free++
  }
  return [...groups.values()]
}

/**
 * Lesson start times grouped by the viewer's own calendar day (a student abroad sees her local clock).
 * Busy times say only «занято».
 */
export function SlotList({
  days, onPick, selected,
}: { days: SlotDayView[]; onPick?: (slot: SlotView) => void; selected?: string | null }) {
  const groups = groupSlotsByLocalDay(days)

  if (!groups.length) {
    return <p className="text-sm text-muted-foreground">Свободного времени для записи пока нет.</p>
  }

  return (
    <div className="space-y-4">
      {groups.map((g) => (
        <div key={g.key}>
          <p className="text-sm font-medium capitalize mb-2">{dayLabel.format(g.first)}</p>
          <div className="flex flex-wrap gap-2">
            {g.slots.map((s) => {
              const time = timeLabel.format(new Date(s.start))
              if (s.status !== "free") {
                return (
                  <span
                    key={s.start}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-sm border",
                      s.status === "mine" ? "border-primary bg-primary/10 text-primary font-medium" : "border-border bg-muted/50 text-muted-foreground line-through"
                    )}
                    title={s.status === "mine" ? "Ваш урок" : "Занято"}
                  >
                    {time}{s.status === "mine" ? " · ваш урок" : ""}
                  </span>
                )
              }
              return (
                <button
                  key={s.start}
                  type="button"
                  disabled={!onPick}
                  onClick={() => onPick?.(s)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-sm border transition-colors",
                    selected === s.start ? "border-primary bg-primary text-primary-foreground" : "border-green-300 bg-green-50 text-green-800",
                    onPick && selected !== s.start && "hover:border-green-500 hover:bg-green-100"
                  )}
                >
                  {time}
                </button>
              )
            })}
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground pt-1">
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-green-50 border border-green-300" /> свободно</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-muted/50 border border-border" /> занято</span>
      </div>
    </div>
  )
}
