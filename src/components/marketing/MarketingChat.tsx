"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { toast } from "sonner"
import { Send, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { clearMarketingChat, sendMarketingChat } from "@/server/actions/marketing"

interface Msg { id: string; role: string; content: string }

const IDEAS = [
  "Составь план публикаций на неделю",
  "Где бесплатно рассказать о студии в Израиле?",
  "Как превратить заявку в запись на пробное?",
  "Придумай 5 тем для родителей детей",
]

export function MarketingChat({ initial, aiReady }: { initial: Msg[]; aiReady: boolean }) {
  const [messages, setMessages] = useState(initial)
  const [text, setText] = useState("")
  const [pending, start] = useTransition()
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => end.current?.scrollIntoView({ behavior: "smooth", block: "end" }), [messages.length])

  function send(q = text) {
    const content = q.trim()
    if (!content || pending) return
    setMessages((m) => [...m, { id: `local-${Date.now()}`, role: "user", content }])
    setText("")
    start(async () => {
      const res = await sendMarketingChat(content)
      if (res.success && res.data) setMessages((m) => [...m, { id: `ai-${Date.now()}`, role: "assistant", content: res.data!.reply }])
      else if (!res.success) toast.error(res.error)
    })
  }

  function clear() {
    if (!confirm("Удалить всю переписку с ИИ-маркетологом? Восстановить её будет нельзя.")) return
    start(async () => {
      const res = await clearMarketingChat()
      if (res.success) setMessages([])
      else toast.error(res.error)
    })
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Спросите о стратегии, темах, площадках. Маркетолог видит только общие цифры (сколько заявок и публикаций), без имён.
        Не пишите сюда данные учеников. {!aiReady && <b className="text-foreground">ИИ ещё не подключён — сначала добавьте ключ (см. «Настройки»).</b>}
      </p>
      <div className="lx-glass lx-rim rounded-2xl p-4 space-y-3 max-h-[60vh] overflow-y-auto">
        {messages.length === 0 && (
          <div className="flex flex-wrap gap-2">
            {IDEAS.map((q) => <button key={q} onClick={() => send(q)} className="lx-btn-ghost rounded-full px-3 py-1.5 text-xs">{q}</button>)}
          </div>
        )}
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap break-words ${m.role === "user" ? "bg-[rgba(229,195,138,0.2)]" : "bg-[rgba(131,198,190,0.12)]"}`} dir="auto">
              {m.content}
            </div>
          </div>
        ))}
        {pending && <div className="text-xs text-muted-foreground">Маркетолог думает…</div>}
        <div ref={end} />
      </div>
      <div className="flex gap-2 items-end">
        <textarea
          className="flex-1 border rounded-xl px-3 py-2 text-sm bg-background min-h-[48px] max-h-40 resize-y"
          placeholder="Ваш вопрос маркетологу"
          value={text}
          maxLength={3000}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send() } }}
        />
        <Button onClick={() => send()} loading={pending} aria-label="Отправить"><Send /></Button>
      </div>
      {messages.length > 0 && <Button variant="ghost" size="sm" onClick={clear} disabled={pending}><Trash2 /> Очистить переписку</Button>}
    </div>
  )
}
