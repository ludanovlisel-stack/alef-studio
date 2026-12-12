"use client"

import { PASSWORD_MIN } from "@/lib/password"
import { useState, useTransition } from "react"
import { resetStudentPassword } from "@/server/actions/students"
import { toast } from "sonner"
import { KeyRound, Eye, EyeOff, Check, Loader2 } from "lucide-react"

export function ResetStudentPasswordForm({ studentId }: { studentId: string }) {
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState("")
  const [showPw, setShowPw] = useState(false)
  const [isPending, startTransition] = useTransition()

  function handleSave() {
    startTransition(async () => {
      const result = await resetStudentPassword(studentId, password)
      if (result.success) {
        toast.success("Пароль изменён. Ученик вышел из кабинета везде, Telegram у него отвязан — пусть подключит заново")
        setPassword("")
        setOpen(false)
      } else {
        toast.error(result.error ?? "Ошибка")
      }
    })
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 px-4 py-2 text-small font-medium rounded-chip border bg-background hover:bg-muted transition-colors"
      >
        <KeyRound className="w-4 h-4" />
        Сменить пароль ученику
      </button>
    )
  }

  return (
    <div className="mt-3 space-y-3 border-t pt-3">
      <p className="text-label text-muted-foreground">Введите новый пароль — не менее {PASSWORD_MIN} символов. Ученик выйдет из кабинета на всех устройствах, а его Telegram отвяжется.</p>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <input
            type={showPw ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Новый пароль"
            className="w-full px-3 py-1.5 pe-9 text-small rounded-chip border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <button aria-label={showPw ? "Скрыть пароль" : "Показать пароль"}
            type="button"
            onClick={() => setShowPw((v) => !v)}
            className="absolute end-2 top-1.5 text-muted-foreground hover:text-foreground"
          >
            {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        <button
          onClick={handleSave}
          disabled={isPending || password.length < PASSWORD_MIN}
          className="flex items-center gap-1 px-3 py-1.5 text-small rounded-chip bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
          Сохранить
        </button>
        <button
          onClick={() => { setOpen(false); setPassword("") }}
          className="px-3 py-1.5 text-small rounded-chip border hover:bg-muted transition-colors"
        >
          Отмена
        </button>
      </div>
    </div>
  )
}
