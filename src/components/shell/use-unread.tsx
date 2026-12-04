"use client"

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { getUnreadMessageCount } from "@/server/actions/messages"

/** Unread messages from the other side; checked on every page change and once a minute */
export function useUnreadMessages(): number {
  const pathname = usePathname()
  const [count, setCount] = useState(0)
  useEffect(() => {
    let alive = true
    const load = () => getUnreadMessageCount().then((n) => { if (alive) setCount(n) }).catch(() => {})
    load()
    const timer = setInterval(() => { if (document.visibilityState === "visible") load() }, 60_000)
    return () => { alive = false; clearInterval(timer) }
  }, [pathname])
  return count
}

/** The small red number on a menu icon */
export function UnreadBadge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null
  return (
    <span className={"pointer-events-none absolute -end-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-shell " + (className ?? "")}>
      {count > 99 ? "99+" : count}
    </span>
  )
}
