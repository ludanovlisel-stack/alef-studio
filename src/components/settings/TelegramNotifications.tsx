"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { Loader2, Send, CheckCircle2, MessageSquare } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  getTelegramStatus, sendTelegramTest, setTelegramPref, startTelegramLink, unlinkTelegram,
} from "@/server/actions/telegram-notify"
import type { NotifyKind } from "@/server/services/notify"

type Status = NonNullable<Awaited<ReturnType<typeof getTelegramStatus>>>

const KINDS: Record<"teacher" | "student", Array<{ kind: NotifyKind; label: string; hint: string }>> = {
  teacher: [
    { kind: "messages", label: "Сообщения учеников", hint: "Ученик написал вам в переписке на сайте" },
    { kind: "homework", label: "Сданные домашние задания", hint: "Ученик сдал ДЗ — можно проверять" },
    { kind: "bookings", label: "Запись и отмена уроков", hint: "Ученик записался на урок или отменил запись" },
    { kind: "reminders", label: "Напоминание об уроке", hint: "Примерно за 15 минут до урока по расписанию" },
  ],
  student: [
    { kind: "messages", label: "Сообщения преподавателя", hint: "Преподаватель ответил вам в переписке" },
    { kind: "homework", label: "Домашние задания", hint: "Новое задание и проверенное задание" },
    { kind: "reminders", label: "Напоминания об уроке", hint: "Вечером накануне и примерно за 15 минут до урока" },
  ],
}

/** Settings block: link the user's Telegram to the site's bot and choose what to be told about */
export function TelegramNotifications({ role }: { role: "teacher" | "student" }) {
  const [status, setStatus] = useState<Status | null>(null)
  const [waiting, setWaiting] = useState(false)
  const [busy, setBusy] = useState(false)
  const pollUntil = useRef(0)

  const load = useCallback(() => getTelegramStatus().then((s) => { if (s) setStatus(s) }), [])
  useEffect(() => { load() }, [load])

  // After opening Telegram, check every few seconds until the chat is linked (at most 3 minutes)
  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(async () => {
      const s = await getTelegramStatus()
      if (s?.linked) {
        setStatus(s)
        setWaiting(false)
        toast.success("Telegram подключён")
      } else if (Date.now() > pollUntil.current) setWaiting(false)
    }, 3000)
    return () => clearInterval(timer)
  }, [waiting])

  async function connect() {
    // The window opens right away (a browser blocks one opened after a wait), the link is filled in after
    const win = window.open("about:blank", "_blank")
    setBusy(true)
    const res = await startTelegramLink()
    setBusy(false)
    if (!res.success) {
      win?.close()
      toast.error(res.error)
      return
    }
    if (win) win.location.href = res.url
    else window.location.href = res.url
    pollUntil.current = Date.now() + 3 * 60_000
    setWaiting(true)
  }

  async function toggle(kind: NotifyKind, on: boolean) {
    setStatus((s) => (s ? { ...s, prefs: { ...s.prefs, [kind]: on } } : s))
    const res = await setTelegramPref(kind, on)
    if (!res.success) {
      toast.error("Не удалось сохранить")
      load()
    }
  }

  async function test() {
    setBusy(true)
    const res = await sendTelegramTest()
    setBusy(false)
    if (res.success) toast.success("Проверочное сообщение отправлено в Telegram")
    else toast.error(res.error)
  }

  async function disconnect() {
    setBusy(true)
    await unlinkTelegram()
    setBusy(false)
    toast.success("Telegram отключён")
    load()
  }

  return (
    <div className="lx-glass lx-rim p-5 sm:p-6 space-y-4">
      <div className="flex items-start gap-4">
        <div className="w-11 h-11 rounded-2xl border border-[rgba(246,230,204,0.25)] bg-[rgba(4,31,36,0.5)] flex items-center justify-center shrink-0">
          <MessageSquare className="w-5 h-5 text-lx-sand" strokeWidth={1.5} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-display text-[24px] leading-tight text-lx-text">Уведомления в Telegram</p>
          <p className="text-sm text-muted-foreground mt-0.5">
            Бот сайта пишет вам в Telegram, когда на сайте происходит что-то важное.
          </p>
        </div>
      </div>

      {status === null ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Загружаю…</div>
      ) : !status.available ? (
        <p className="text-sm text-muted-foreground">Бот уведомлений пока не настроен на сайте.</p>
      ) : status.linked ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 p-3">
          <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
          <span className="flex-1 min-w-[160px] text-sm">
            Подключён{status.username ? <> · <span className="font-medium">@{status.username}</span></> : null}
          </span>
          <Button size="sm" variant="outline" onClick={test} disabled={busy}><Send className="w-3.5 h-3.5 mr-1.5" />Проверить</Button>
          <Button size="sm" variant="ghost" onClick={disconnect} disabled={busy} className="text-muted-foreground">Отключить</Button>
        </div>
      ) : (
        <div className="space-y-2">
          <Button onClick={connect} disabled={busy || waiting}>
            {busy || waiting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
            {waiting ? "Жду подтверждения в Telegram…" : "Подключить Telegram"}
          </Button>
          <p className="text-xs text-muted-foreground">
            Откроется Telegram с ботом сайта — нажмите там «Start» («Запустить»). После этого здесь появится «Подключён».
          </p>
        </div>
      )}

      {status?.available && (
        <div className="border-t border-border pt-3 space-y-1">
          <p className="text-sm font-medium mb-1">О чём сообщать</p>
          {KINDS[role].map((k) => (
            <label key={k.kind} className="flex items-start gap-3 py-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={status.prefs[k.kind]}
                onChange={(e) => toggle(k.kind, e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-primary"
              />
              <span className="min-w-0">
                <span className="block text-sm">{k.label}</span>
                <span className="block text-xs text-muted-foreground">{k.hint}</span>
              </span>
            </label>
          ))}
        </div>
      )}
    </div>
  )
}
