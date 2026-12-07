"use client"

import { useState } from "react"
import Link from "next/link"
import { CheckCircle2, Send } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { requestPasswordReset } from "@/server/actions/password-reset"

export function ForgotForm() {
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [stagingLink, setStagingLink] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    const res = await requestPasswordReset(email).catch(() => ({ success: false as const, error: "Не получилось. Попробуйте ещё раз." }))
    setLoading(false)
    if (res.success) {
      setDone(true)
      if ("stagingLink" in res && res.stagingLink) setStagingLink(res.stagingLink)
    }
    else toast.error(res.error)
  }

  if (done) {
    return (
      <div className="space-y-4 text-[15px] text-lx-cream">
        {stagingLink && (
          <p className="rounded-2xl border border-[#b4542f] bg-[rgba(180,84,47,0.15)] p-3 text-sm">
            Тестовая версия: письма и Telegram здесь не отправляются, поэтому ссылка показана прямо тут.{" "}
            <Link href={stagingLink} className="font-semibold underline">Задать новый пароль</Link>
          </p>
        )}
        <p className="flex items-start gap-2">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-lx-sand" />
          <span>Готово! Если к вашему кабинету подключён Telegram, ссылка для нового пароля уже пришла туда — от бота сайта.</span>
        </p>
        <p className="text-lx-muted">
          Если Telegram не подключён, мы сообщили преподавателю: вам пришлют новый пароль.
        </p>
        <Link href="/login" className="lx-btn-ghost inline-flex h-11 items-center rounded-full px-5 text-sm font-medium">Вернуться ко входу</Link>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="email" className="text-lx-cream">Email</Label>
        <Input id="email" type="email" placeholder="ваш@email.com" value={email} onChange={(e) => setEmail(e.target.value)}
          required autoComplete="email" className="h-12 text-[15px]" />
      </div>
      <Button type="submit" size="xl" className="w-full" loading={loading} paw>
        <Send className="h-4 w-4" /> Прислать ссылку
      </Button>
    </form>
  )
}
