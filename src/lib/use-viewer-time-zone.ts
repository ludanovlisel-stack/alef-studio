"use client"

import { useSyncExternalStore } from "react"

// The server renders in UTC, so a time printed there is 2–3 hours off for everyone. The page is first drawn
// in Israel time (where the teacher works) and, once in the browser, redrawn in the viewer's own zone.
// (Text marked suppressHydrationWarning is never redrawn by React, so formatting alone is not enough.)

const ISRAEL = "Asia/Jerusalem"
const subscribe = () => () => {}

export function useViewerTimeZone() {
  return useSyncExternalStore(subscribe, () => Intl.DateTimeFormat().resolvedOptions().timeZone || ISRAEL, () => ISRAEL)
}
