"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { Loader2, MessageCircle, Send } from "lucide-react"
import { cn } from "@/lib/utils"
import { getThread, sendMessage, type ChatMessage } from "@/server/actions/messages"
import { useAttachments } from "@/components/attachments/useAttachments"
import { AttachButtons, AttachmentList, AttachTray } from "@/components/attachments/Attachments"

interface Props {
  /** The teacher's view of one student's thread; a student's own thread needs none */
  studentId?: string
  viewerIsTeacher: boolean
  myInitial: string
  otherInitial: string
  emptyText: string
  placeholder?: string
  className?: string
}

const POLL_MS = 15_000
const timeFmt = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" })
const dayFmt = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" })

function stamp(iso: string) {
  const d = new Date(iso)
  const today = new Date()
  const sameDay = d.toDateString() === today.toDateString()
  return sameDay ? timeFmt.format(d) : `${dayFmt.format(d)}, ${timeFmt.format(d)}`
}

/** A chat between a student and the teacher: newest at the bottom, checked for new messages every few seconds */
export function ChatThread({ studentId, viewerIsTeacher, myInitial, otherInitial, emptyText, placeholder, className }: Props) {
  const [messages, setMessages] = useState<ChatMessage[] | null>(null)
  const [text, setText] = useState("")
  const [sending, setSending] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const lastId = useRef<string | null>(null)
  const att = useAttachments(studentId)

  const load = useCallback(() => {
    getThread(studentId).then((res) => setMessages(res ?? [])).catch(() => {})
  }, [studentId])

  useEffect(() => {
    load()
    const timer = setInterval(() => { if (document.visibilityState === "visible") load() }, POLL_MS)
    return () => clearInterval(timer)
  }, [load])

  // Keep the newest message in view when one arrives
  useEffect(() => {
    const last = messages?.[messages.length - 1]?.id ?? null
    if (last && last !== lastId.current && listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
    lastId.current = last
  }, [messages])

  async function send() {
    const value = text.trim()
    if (sending) return
    if (att.uploading || att.recording) {
      toast.error("Подождите, файл ещё загружается")
      return
    }
    if (!value && !att.readyIds.length) return
    setSending(true)
    const res = await sendMessage(value, studentId, att.readyIds)
    setSending(false)
    if (!res.success) {
      toast.error(res.error)
      return
    }
    setText("")
    att.clear()
    setMessages((prev) => [...(prev ?? []), res.message])
  }

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div ref={listRef} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto scrollbar-thin pe-1">
        {messages === null ? (
          <div className="flex flex-1 items-center justify-center gap-2 py-6 text-sm text-lx-muted"><Loader2 className="h-4 w-4 animate-spin" /> Загружаю…</div>
        ) : messages.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 py-6 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[rgba(246,230,204,0.3)] bg-[rgba(4,31,36,0.5)] text-lx-sand"><MessageCircle className="h-5 w-5" /></span>
            <p className="max-w-[34ch] text-sm text-lx-muted">{emptyText}</p>
          </div>
        ) : (
          messages.map((m) => {
            const mine = m.fromTeacher === viewerIsTeacher
            return (
              <div key={m.id} className={cn("flex items-start gap-2.5", mine && "flex-row-reverse")}>
                <span className={cn("mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold", mine ? "border border-[rgba(246,230,204,0.5)] bg-[radial-gradient(circle_at_35%_30%,#fff1d4,#dfbd91)] text-[#173c3a]" : "border border-[rgba(131,198,190,0.45)] bg-[rgba(40,124,121,0.45)] text-lx-text")}>
                  {mine ? myInitial : otherInitial}
                </span>
                <div className={cn("min-w-0 max-w-[85%]", mine && "text-end")}>
                  <div
                    dir="auto"
                    className={cn(
                      "inline-block max-w-full whitespace-pre-wrap break-words rounded-[18px] border px-3.5 py-2.5 text-start text-[14px] leading-snug",
                      mine
                        ? "rounded-se-[6px] border-[rgba(246,230,204,0.5)] bg-[linear-gradient(160deg,#fbf0dc,#e9d1a8)] text-[#173c3a]"
                        : "rounded-ss-[6px] border-[rgba(131,198,190,0.28)] bg-[linear-gradient(135deg,rgba(131,198,190,0.18),rgba(8,52,55,0.7))] text-lx-text",
                    )}
                  >
                    {m.text}
                    {m.attachments?.length > 0 && <AttachmentList items={m.attachments} className={cn("whitespace-normal", m.text && "mt-2")} />}
                  </div>
                  <p className="mt-1 text-[11px] text-lx-muted">{stamp(m.createdAt)}</p>
                </div>
              </div>
            )
          })
        )}
      </div>

      <AttachTray draft={att} className="mt-3" />
      <form
        onSubmit={(e) => { e.preventDefault(); send() }}
        className="mt-3 flex items-end gap-1 rounded-[22px] border border-[rgba(246,230,204,0.22)] bg-[rgba(4,31,36,0.55)] ps-1 pe-1 py-1 focus-within:border-[rgba(246,230,204,0.5)]"
      >
        <AttachButtons draft={att} className="mb-0.5" />
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              send()
            }
          }}
          rows={Math.min(4, Math.max(1, text.split("\n").length))}
          dir="auto"
          maxLength={4000}
          placeholder={placeholder ?? "Написать сообщение…"}
          aria-label="Сообщение"
          className="min-h-9 flex-1 resize-none bg-transparent py-2 text-base text-lx-text outline-none placeholder:text-lx-muted md:text-sm"
        />
        <button
          type="submit"
          disabled={sending || att.uploading || (!text.trim() && !att.readyIds.length)}
          aria-label="Отправить"
          className="lx-btn-sand mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full disabled:opacity-40"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>
    </div>
  )
}
