// Date-time fields show Israel time, whatever zone the browser is in.

const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })

/** A moment → «2026-12-05T18:00» in Israel time, for <input type="datetime-local"> */
export function israelLocalInput(iso: string | Date | null) {
  if (!iso) return ""
  const p = Object.fromEntries(fmt.formatToParts(new Date(iso)).map((x) => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}

/** «2026-12-05T18:00» typed as Israel time → the exact moment (Israel is UTC+2 in winter, UTC+3 in summer) */
export function israelIso(local: string) {
  const guess = new Date(`${local}:00Z`)
  for (const off of [2, 3]) {
    const at = new Date(guess.getTime() - off * 3_600_000)
    if (israelLocalInput(at) === local) return at.toISOString()
  }
  return new Date(`${local}:00+02:00`).toISOString()
}

export const israelDateTime = new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Jerusalem", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })
