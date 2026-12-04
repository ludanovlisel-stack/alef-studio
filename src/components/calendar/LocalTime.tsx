"use client"

/** A time in the viewer's own time zone (the server renders in UTC, so the browser corrects it) */
export function LocalTime({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {new Date(iso).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}
    </time>
  )
}

/** A weekday, date and time in the viewer's own time zone: «вторник, 9 дек., 18:00» */
export function LocalDateTime({ iso, withWeekday = true }: { iso: string; withWeekday?: boolean }) {
  const d = new Date(iso)
  const day = d.toLocaleDateString("ru-RU", { weekday: withWeekday ? "long" : undefined, day: "numeric", month: "short" })
  const time = d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {day}, {time}
    </time>
  )
}
