"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { updateStudentInfo } from "@/server/actions/students"
import { toast } from "sonner"
import { Pencil, X, Check, Loader2 } from "lucide-react"

interface Props {
  studentId: string
  current: {
    age: number | null
    country: string | null
    phone: string | null
    goals: string | null
    guardianName: string | null
    guardianContact: string | null
    isMinor: boolean
  }
}

export function StudentInfoEditForm({ studentId, current }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [form, setForm] = useState({
    age: current.age?.toString() ?? "",
    country: current.country ?? "",
    phone: current.phone ?? "",
    goals: current.goals ?? "",
    guardianName: current.guardianName ?? "",
    guardianContact: current.guardianContact ?? "",
  })

  function set(key: string, value: string) {
    setForm((p) => ({ ...p, [key]: value }))
  }

  function handleSave() {
    startTransition(async () => {
      const result = await updateStudentInfo(studentId, {
        age: form.age ? Number(form.age) : null,
        country: form.country || null,
        phone: form.phone || null,
        goals: form.goals || null,
        guardianName: form.guardianName || null,
        guardianContact: form.guardianContact || null,
      })
      if (result.success) {
        toast.success("Данные сохранены")
        router.refresh()
        setOpen(false)
      } else {
        toast.error(result.error ?? "Ошибка при сохранении")
      }
    })
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1 text-label text-muted-foreground hover:text-foreground transition-colors"
      >
        <Pencil className="w-3 h-3" /> Редактировать
      </button>
    )
  }

  return (
    <div className="mt-3 space-y-3 border-t pt-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-label font-medium text-muted-foreground">Возраст</label>
          <input
            type="number"
            min={1}
            max={120}
            value={form.age}
            onChange={(e) => set("age", e.target.value)}
            placeholder="25"
            className="w-full px-3 py-1.5 text-small rounded-chip border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>
        <div className="space-y-1">
          <label className="text-label font-medium text-muted-foreground">Страна</label>
          <input
            value={form.country}
            onChange={(e) => set("country", e.target.value)}
            placeholder="Россия, Израиль..."
            className="w-full px-3 py-1.5 text-small rounded-chip border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>
      </div>
      <div className="space-y-1">
        <label className="text-label font-medium text-muted-foreground">Телефон</label>
        <input
          type="tel"
          value={form.phone}
          onChange={(e) => set("phone", e.target.value)}
          placeholder="+972 50 000 0000"
          className="w-full px-3 py-1.5 text-small rounded-chip border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
      </div>
      <div className="space-y-1">
        <label className="text-label font-medium text-muted-foreground">Цели обучения</label>
        <textarea
          value={form.goals}
          onChange={(e) => set("goals", e.target.value)}
          rows={3}
          placeholder="Хочу читать на иврите..."
          className="w-full px-3 py-1.5 text-small rounded-chip border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
        />
      </div>
      {current.isMinor && (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-label font-medium text-muted-foreground">Имя родителя</label>
            <input
              value={form.guardianName}
              onChange={(e) => set("guardianName", e.target.value)}
              placeholder="Имя родителя"
              className="w-full px-3 py-1.5 text-small rounded-chip border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
          <div className="space-y-1">
            <label className="text-label font-medium text-muted-foreground">Контакт родителя</label>
            <input
              value={form.guardianContact}
              onChange={(e) => set("guardianContact", e.target.value)}
              placeholder="Телефон или email"
              className="w-full px-3 py-1.5 text-small rounded-chip border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
        </div>
      )}
      <div className="flex gap-2 justify-end">
        <button
          onClick={() => setOpen(false)}
          className="flex items-center gap-1 px-3 py-1.5 text-small rounded-chip border hover:bg-muted transition-colors"
        >
          <X className="w-3.5 h-3.5" /> Отмена
        </button>
        <button
          onClick={handleSave}
          disabled={isPending}
          className="flex items-center gap-1 px-3 py-1.5 text-small rounded-chip bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
          Сохранить
        </button>
      </div>
    </div>
  )
}
