"use client"

import { PASSWORD_MIN } from "@/lib/password"
import { useState, useTransition } from "react"
import { changeOwnPassword } from "@/server/actions/students"
import { toast } from "sonner"
import { signOut } from "next-auth/react"
import { Eye, EyeOff, Loader2, Check } from "lucide-react"

export function ChangePasswordForm() {
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState("")
  const [next, setNext] = useState("")
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNext, setShowNext] = useState(false)
  const [isPending, startTransition] = useTransition()

  function handleSave() {
    startTransition(async () => {
      const result = await changeOwnPassword(current, next)
      if (result.success) {
        // The change ends every sign-in, this one too
        toast.success("Пароль изменён. Войдите с новым паролем")
        setCurrent(""); setNext(""); setOpen(false)
        setTimeout(() => signOut({ callbackUrl: "/login" }), 1200)
      } else {
        toast.error(result.error ?? "Ошибка")
      }
    })
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="text-sm text-primary hover:underline transition-colors"
      >
        Сменить пароль
      </button>
    )
  }

  return (
    <div className="mt-3 space-y-3 border-t pt-3">
      <div className="space-y-2">
        <label className="text-xs text-muted-foreground">Текущий пароль</label>
        <div className="relative">
          <input
            type={showCurrent ? "text" : "password"}
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            placeholder="Введите текущий пароль"
            className="w-full px-3 py-2 pr-9 text-sm rounded-lg border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <button type="button" onClick={() => setShowCurrent((v) => !v)} className="absolute right-2 top-2 text-muted-foreground hover:text-foreground">
            {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>
      <div className="space-y-2">
        <label className="text-xs text-muted-foreground">Новый пароль (минимум {PASSWORD_MIN} символов)</label>
        <div className="relative">
          <input
            type={showNext ? "text" : "password"}
            value={next}
            onChange={(e) => setNext(e.target.value)}
            placeholder="Введите новый пароль"
            className="w-full px-3 py-2 pr-9 text-sm rounded-lg border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <button type="button" onClick={() => setShowNext((v) => !v)} className="absolute right-2 top-2 text-muted-foreground hover:text-foreground">
            {showNext ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>
      <div className="flex gap-2">
        <button
          onClick={handleSave}
          disabled={isPending || !current || next.length < PASSWORD_MIN}
          className="flex items-center gap-1.5 px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
          Сохранить
        </button>
        <button
          onClick={() => { setOpen(false); setCurrent(""); setNext("") }}
          className="px-4 py-2 text-sm rounded-lg border hover:bg-muted transition-colors"
        >
          Отмена
        </button>
      </div>
    </div>
  )
}
