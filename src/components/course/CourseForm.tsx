"use client"

import { useRef, useState, useTransition } from "react"
import { createCourse } from "@/server/actions/courses"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2 } from "lucide-react"

const LEVELS = [
  { value: "ZERO", label: "Нулевой (ноль)" },
  { value: "ALEF", label: "Алеф" },
  { value: "ALEF_PLUS", label: "Алеф+" },
  { value: "BET", label: "Бет" },
  { value: "GIMEL", label: "Гимель" },
  { value: "DALET", label: "Далет" },
  { value: "HE", label: "Хе" },
  { value: "YAEL", label: "Яэль" },
]

export default function CourseForm() {
  const formRef = useRef<HTMLFormElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    const fd = new FormData(e.currentTarget)
    startTransition(async () => {
      const result = await createCourse(fd)
      if (result && !result.success) setError(result.error)
    })
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-4 py-3">
          {error}
        </div>
      )}

      <div>
        <Label htmlFor="titleRu">Название курса (рус) *</Label>
        <Input
          id="titleRu"
          name="titleRu"
          placeholder="Иврит с нуля"
          className="mt-1.5"
          required
          autoFocus
        />
      </div>

      <div>
        <Label htmlFor="titleHe">Название на иврите</Label>
        <Input
          id="titleHe"
          name="titleHe"
          placeholder="עברית מאפס"
          className="mt-1.5 text-right"
          dir="rtl"
        />
      </div>

      <div>
        <Label htmlFor="level">Уровень</Label>
        <select
          id="level"
          name="level"
          defaultValue="ZERO"
          className="mt-1.5 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        >
          {LEVELS.map((l) => (
            <option key={l.value} value={l.value}>{l.label}</option>
          ))}
        </select>
      </div>

      <div>
        <Label htmlFor="descriptionRu">Описание</Label>
        <textarea
          id="descriptionRu"
          name="descriptionRu"
          placeholder="Краткое описание курса для учеников..."
          rows={3}
          className="mt-1.5 w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      <div className="flex gap-3 pt-2">
        <Button type="submit" disabled={isPending}>
          {isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
          Создать курс
        </Button>
        <Button type="button" variant="outline" onClick={() => history.back()}>
          Отмена
        </Button>
      </div>
    </form>
  )
}
