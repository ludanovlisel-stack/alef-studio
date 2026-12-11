"use client"

import { useViewerTimeZone } from "@/lib/use-viewer-time-zone"

/** A time in the viewer's own time zone (Israel time until the browser knows its zone) */
export function LocalTime({ iso }: { iso: string }) {
  const timeZone = useViewerTimeZone()
  return <time dateTime={iso}>{new Date(iso).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone })}</time>
}

/** A weekday, date and time in the viewer's own time zone: «вторник, 9 дек., 18:00» */
export function LocalDateTime({ iso, withWeekday = true }: { iso: string; withWeekday?: boolean }) {
  const timeZone = useViewerTimeZone()
  const d = new Date(iso)
  const day = d.toLocaleDateString("ru-RU", { weekday: withWeekday ? "long" : undefined, day: "numeric", month: "short", timeZone })
  const time = d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone })
  return (
    <time dateTime={iso}>
      {day}, {time}
    </time>
  )
}
