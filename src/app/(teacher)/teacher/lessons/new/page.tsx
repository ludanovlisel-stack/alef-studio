"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createLesson } from "@/server/actions/lessons"
import { toast } from "sonner"
import { HEBREW_LEVELS, getLevelLabel } from "@/lib/utils"
import { ArrowLeft, Loader2 } from "lucide-react"
import Link from "next/link"

export default function NewLessonPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    titleRu: "",
    titleHe: "",
    descriptionRu: "",
    level: "ZERO" as const,
    durationMinutes: 45,
    tags: "",
  })

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.titleRu.trim()) {
      toast.error("Введите название урока")
      return
    }

    setLoading(true)
    const result = await createLesson({
      titleRu: form.titleRu,
      titleHe: form.titleHe || undefined,
      descriptionRu: form.descriptionRu || undefined,
      level: form.level,
      durationMinutes: form.durationMinutes,
      tags: form.tags ? form.tags.split(",").map((t) => t.trim()).filter(Boolean) : [],
    })

    if (result.success) {
      toast.success("Урок создан")
      router.push(`/teacher/lessons/${result.data?.lessonId}`)
    } else {
      toast.error(result.error ?? "Ошибка")
      setLoading(false)
    }
  }

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <Link href="/teacher/lessons">
          <Button variant="ghost" size="sm" className="mb-4">
            <ArrowLeft className="w-4 h-4 mr-2" />
            К урокам
          </Button>
        </Link>
        <h1 className="text-2xl font-bold text-foreground">Новый урок</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Заполните основные данные, затем добавьте контент в редакторе
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="titleRu">Название (русский) *</Label>
          <Input
            id="titleRu"
            value={form.titleRu}
            onChange={(e) => setForm((f) => ({ ...f, titleRu: e.target.value }))}
            placeholder="Алфавит иврита — урок 1"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="titleHe">Название (иврит)</Label>
          <Input
            id="titleHe"
            value={form.titleHe}
            onChange={(e) => setForm((f) => ({ ...f, titleHe: e.target.value }))}
            placeholder="שיעור 1 — אלפבית עברי"
            dir="rtl"
            className="text-right hebrew-text"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="descriptionRu">Описание</Label>
          <textarea
            id="descriptionRu"
            value={form.descriptionRu}
            onChange={(e) => setForm((f) => ({ ...f, descriptionRu: e.target.value }))}
            placeholder="Краткое описание урока..."
            rows={3}
            className="w-full px-3 py-2 border border-input bg-background rounded-md text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring resize-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="level">Уровень</Label>
            <select
              id="level"
              value={form.level}
              onChange={(e) => setForm((f) => ({ ...f, level: e.target.value as typeof f.level }))}
              className="w-full px-3 py-2 border border-input bg-background rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-ring"
            >
              {HEBREW_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {getLevelLabel(l, "ru")}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="duration">Длительность (мин)</Label>
            <Input
              id="duration"
              type="number"
              min={5}
              max={180}
              value={form.durationMinutes}
              onChange={(e) => setForm((f) => ({ ...f, durationMinutes: parseInt(e.target.value) || 45 }))}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="tags">Теги (через запятую)</Label>
          <Input
            id="tags"
            value={form.tags}
            onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
            placeholder="алфавит, произношение, буквы"
          />
        </div>

        <div className="flex gap-3 pt-2">
          <Button type="submit" disabled={loading}>
            {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Создать и перейти к редактору
          </Button>
          <Link href="/teacher/lessons">
            <Button type="button" variant="outline">
              Отмена
            </Button>
          </Link>
        </div>
      </form>
    </div>
  )
}
