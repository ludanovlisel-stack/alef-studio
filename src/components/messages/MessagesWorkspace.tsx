"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { ChevronLeft, Search, User } from "lucide-react"
import { cn } from "@/lib/utils"
import { ChatThread } from "@/components/messages/ChatThread"
import type { Conversation } from "@/server/actions/messages"

const timeFmt = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" })
const dayFmt = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short" })
const when = (iso: string) => {
  const d = new Date(iso)
  return d.toDateString() === new Date().toDateString() ? timeFmt.format(d) : dayFmt.format(d)
}

/** The teacher's chats: students on one side, the open thread on the other (one at a time on a phone) */
export function MessagesWorkspace({
  conversations, selected: initial, myInitial,
}: { conversations: Conversation[]; selected: string | null; myInitial: string }) {
  const router = useRouter()
  const [selected, setSelected] = useState<string | null>(initial)
  const [opened, setOpened] = useState<Set<string>>(new Set(initial ? [initial] : []))
  const [query, setQuery] = useState("")

  // New messages from students show up in the list without reloading the page
  useEffect(() => {
    const timer = setInterval(() => { if (document.visibilityState === "visible") router.refresh() }, 30_000)
    return () => clearInterval(timer)
  }, [router])

  function open(id: string | null) {
    setSelected(id)
    if (id) setOpened((prev) => new Set(prev).add(id))
    router.replace(id ? `/teacher/messages?s=${id}` : "/teacher/messages", { scroll: false })
  }

  const q = query.trim().toLowerCase()
  const list = q ? conversations.filter((c) => c.name.toLowerCase().includes(q)) : conversations
  const current = conversations.find((c) => c.studentId === selected) ?? null

  if (!conversations.length) {
    return <p className="text-sm text-muted-foreground">Учеников пока нет — переписка появится, когда вы добавите ученика.</p>
  }

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 md:grid-cols-[minmax(240px,320px)_minmax(0,1fr)]">
      {/* Students */}
      <div className={cn("flex min-h-0 min-w-0 flex-col rounded-xl border border-border bg-card", current && "hidden md:flex")}>
        <div className="border-b border-border p-3">
          <label className="flex items-center gap-2 rounded-lg border border-border px-3">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Найти ученика"
              className="h-9 flex-1 bg-transparent text-base outline-none md:text-sm" />
          </label>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto scrollbar-thin p-1.5">
          {list.map((c) => {
            const unread = opened.has(c.studentId) ? 0 : c.unread
            return (
              <li key={c.studentId}>
                <button
                  type="button"
                  onClick={() => open(c.studentId)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-start transition-colors",
                    selected === c.studentId ? "bg-neutral-soft" : "hover:bg-muted/50",
                  )}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-mint text-sm font-semibold">
                    {c.name.trim()[0]?.toUpperCase() ?? "?"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className={cn("flex-1 truncate text-sm", unread ? "font-semibold" : "font-medium")}>{c.name}</span>
                      {c.lastAt && <span className="shrink-0 text-[11px] text-muted-foreground">{when(c.lastAt)}</span>}
                    </span>
                    <span className="flex items-center gap-2">
                      <span dir="auto" className="flex-1 truncate text-xs text-muted-foreground">
                        {c.lastText ? `${c.lastFromTeacher ? "Вы: " : ""}${c.lastText}` : "Сообщений пока нет"}
                      </span>
                      {unread > 0 && (
                        <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">{unread}</span>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
          {list.length === 0 && <li className="p-3 text-sm text-muted-foreground">Никого не нашлось</li>}
        </ul>
      </div>

      {/* Thread */}
      <div className={cn("flex min-h-[420px] min-w-0 flex-col rounded-xl border border-border bg-card p-4", !current && "hidden md:flex")}>
        {current ? (
          <>
            <div className="mb-3 flex items-center gap-2 border-b border-border pb-3">
              <button type="button" onClick={() => open(null)} className="rounded p-1 text-muted-foreground hover:text-foreground md:hidden" aria-label="К списку учеников">
                <ChevronLeft className="h-5 w-5 rtl:-scale-x-100" />
              </button>
              <p className="flex-1 truncate font-semibold">{current.name}</p>
              <Link href={`/teacher/students/${current.studentId}`} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                <User className="h-3.5 w-3.5" /> Карточка ученика
              </Link>
            </div>
            <ChatThread
              key={current.studentId}
              studentId={current.studentId}
              viewerIsTeacher
              myInitial={myInitial}
              otherInitial={current.name.trim()[0]?.toUpperCase() ?? "?"}
              emptyText={`Напишите ${current.name} — сообщение появится у ученика на главной странице.`}
              placeholder="Написать ученику…"
              className="min-h-0 flex-1"
            />
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">Выберите ученика слева</div>
        )}
      </div>
    </div>
  )
}
