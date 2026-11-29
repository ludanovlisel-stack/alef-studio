"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { createHomework } from "@/server/actions/homework"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"
import { Loader2, ChevronLeft } from "lucide-react"
import Link from "next/link"
import { getLevelLabel } from "@/lib/utils"

interface Props {
  students: { id: string; name: string }[]
  lessons: { id: string; titleRu: string; level: string }[]
}

export function NewHomeworkForm({ students, lessons }: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    studentId: students[0]?.id ?? "",
    title: "",
    instructions: "",
    lessonId: "",
    dueDate: "",
  })

  function set(key: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title.trim()) {
      toast.error("Введите название задания")
      return
    }
    setLoading(true)
    const res = await createHomework({
      studentId: form.studentId,
      title: form.title.trim(),
      instructions: form.instructions.trim() || undefined,
      lessonId: form.lessonId || undefined,
      dueDate: form.dueDate || undefined,
    })
    setLoading(false)
    if (res.success) {
      toast.success("Задание создано")
      router.push("/teacher/homework")
    } else {
      toast.error(res.error)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Back */}
      <Link href="/teacher/homework" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
        <ChevronLeft className="w-4 h-4" /> Назад
      </Link>

      <div className="bg-card border rounded-xl p-5 space-y-4">
        {/* Student */}
        <div className="space-y-1.5">
          <Label htmlFor="student">Ученик</Label>
          <select
            id="student"
            value={form.studentId}
            onChange={(e) => set("studentId", e.target.value)}
            className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>

        {/* Title */}
        <div className="space-y-1.5">
          <Label htmlFor="title">Название задания *</Label>
          <Input
            id="title"
            placeholder="Например: Выучить алфавит"
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
          />
        </div>

        {/* Instructions */}
        <div className="space-y-1.5">
          <Label htmlFor="instructions">Инструкция</Label>
          <textarea
            id="instructions"
            rows={4}
            placeholder="Опишите что нужно сделать..."
            value={form.instructions}
            onChange={(e) => set("instructions", e.target.value)}
            className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
          />
        </div>

        {/* Lesson link */}
        {lessons.length > 0 && (
          <div className="space-y-1.5">
            <Label htmlFor="lesson">Привязать к уроку (необязательно)</Label>
            <select
              id="lesson"
              value={form.lessonId}
              onChange={(e) => set("lessonId", e.target.value)}
              className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="">— Без урока —</option>
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.titleRu} ({getLevelLabel(l.level, "ru")})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Due date */}
        <div className="space-y-1.5">
          <Label htmlFor="dueDate">Срок сдачи</Label>
          <Input
            id="dueDate"
            type="date"
            value={form.dueDate}
            onChange={(e) => set("dueDate", e.target.value)}
          />
        </div>
      </div>

      <div className="flex gap-3">
        <Button type="submit" disabled={loading} className="flex-1">
          {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          Создать задание
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push("/teacher/homework")}>
          Отмена
        </Button>
      </div>
    </form>
  )
}
