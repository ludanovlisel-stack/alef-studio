// Rules for the student's «Следующий урок» card and the «Как прошёл урок?» rating.
// Pure functions shared by the server and the card, so both count time the same way.

/** «Перейти на урок» appears this many minutes before the start and stays until the end */
export const JOIN_MINUTES_BEFORE = 15
/** A lesson that ended within this many days may still be rated */
export const FEEDBACK_DAYS = 7
export const FEEDBACK_COMMENT_MAX = 500

const MIN = 60_000
const HOUR = 60 * MIN

/** The teacher's permanent lesson link: an https address only (Zoom, Google Meet…) */
export function isLessonLink(url: string): boolean {
  try {
    const u = new URL(url)
    return u.protocol === "https:" && !!u.hostname && !/\s/.test(url)
  } catch {
    return false
  }
}

/** True from JOIN_MINUTES_BEFORE minutes before the start until the end of the lesson */
export function joinOpen(startMs: number, endMs: number, nowMs: number): boolean {
  return nowMs >= startMs - JOIN_MINUTES_BEFORE * MIN && nowMs <= endMs
}

/** The student may press «Не смогу» themselves only this long before the start */
export function canCancelAt(startMs: number, nowMs: number, cancelHours: number): boolean {
  return startMs - nowMs >= cancelHours * HOUR
}

/** «через 2 д 5 ч», «через 3 ч 10 мин», «через 7 мин», «идёт сейчас» */
export function countdownLabel(startMs: number, endMs: number, nowMs: number): string {
  if (nowMs >= startMs) return nowMs <= endMs ? "идёт сейчас" : "закончился"
  const mins = Math.ceil((startMs - nowMs) / MIN)
  const d = Math.floor(mins / (24 * 60))
  const h = Math.floor((mins % (24 * 60)) / 60)
  const m = mins % 60
  if (d > 0) return `через ${d} д ${h} ч`
  if (h > 0) return m ? `через ${h} ч ${m} мин` : `через ${h} ч`
  return `через ${m} мин`
}
