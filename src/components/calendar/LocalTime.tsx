"use client"

/** A time in the viewer's own time zone (the server renders in UTC, so the browser corrects it) */
export function LocalTime({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {new Date(iso).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}
    </time>
  )
}
