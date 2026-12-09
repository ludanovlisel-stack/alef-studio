"use client"

import { PASSWORD_MIN } from "@/lib/password"
import { useState, useTransition } from "react"
import { changeOwnPassword } from "@/server/actions/students"
import { toast } from "sonner"
import { signOut } from "next-auth/react"
import { Eye, EyeOff, Loader2, Check } from "lucide-react"
import { fieldClass } from "@/components/ui/input"
import { cn } from "@/lib/utils"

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
        className="text-small text-primary hover:underline transition-colors"
      >
        Сменить пароль
      </button>
    )
  }

  return (
    <div className="mt-3 space-y-3 border-t pt-3">
      <div className="space-y-2">
        <label htmlFor="pw-current" className="text-small font-semibold text-lx-cream">Текущий пароль</label>
        <div className="relative">
          <input
            id="pw-current"
            autoComplete="current-password"
            type={showCurrent ? "text" : "password"}
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            placeholder="Введите текущий пароль"
            className={cn(fieldClass, "h-11 pe-12")}
          />
          <button type="button" onClick={() => setShowCurrent((v) => !v)} aria-label={showCurrent ? "Скрыть пароль" : "Показать пароль"} aria-pressed={showCurrent} className="ds-press absolute end-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-ink-3 hover:bg-lx-cream/8 hover:text-ink">
            {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>
      <div className="space-y-2">
        <label htmlFor="pw-next" className="text-small font-semibold text-lx-cream">Новый пароль (минимум {PASSWORD_MIN} символов)</label>
        <div className="relative">
          <input
            id="pw-next"
            autoComplete="new-password"
            type={showNext ? "text" : "password"}
            value={next}
            onChange={(e) => setNext(e.target.value)}
            placeholder="Введите новый пароль"
            className={cn(fieldClass, "h-11 pe-12")}
          />
          <button type="button" onClick={() => setShowNext((v) => !v)} aria-label={showNext ? "Скрыть пароль" : "Показать пароль"} aria-pressed={showNext} className="ds-press absolute end-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-ink-3 hover:bg-lx-cream/8 hover:text-ink">
            {showNext ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>
      <div className="flex gap-2">
        <button
          onClick={handleSave}
          disabled={isPending || !current || next.length < PASSWORD_MIN}
          className="flex items-center gap-1.5 px-4 py-2 text-small rounded-chip bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
          Сохранить
        </button>
        <button
          onClick={() => { setOpen(false); setCurrent(""); setNext("") }}
          className="px-4 py-2 text-small rounded-chip border hover:bg-muted transition-colors"
        >
          Отмена
        </button>
      </div>
    </div>
  )
}
