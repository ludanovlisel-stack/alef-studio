"use client"

import { useState, useEffect } from "react"
import { useRouter, useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"
import { HEBREW_LEVELS, getLevelLabel } from "@/lib/utils"
import { EXERCISE_TYPE_LABELS } from "@/types/exercise"
import type { ExerciseType, ExerciseData } from "@/types/exercise"
import { ArrowLeft, Loader2, Trash2 } from "lucide-react"
import Link from "next/link"
import ExerciseContentEditor from "@/components/exercise/ExerciseContentEditor"
import { updateExercise, deleteExercise } from "@/server/actions/exercises"

export default function EditExercisePage() {
  const router = useRouter()
  const { id } = useParams<{ id: string }>()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [exercise, setExercise] = useState<ExerciseData | null>(null)
  const [form, setForm] = useState<{ titleRu: string; instructions: string; explanation: string; level: "ZERO" | "ALEF" | "ALEF_PLUS" | "BET" | "GIMEL" | "DALET" | "HE"; durationSeconds: number }>({ titleRu: "", instructions: "", explanation: "", level: "ZERO", durationSeconds: 60 })
  const [content, setContent] = useState<unknown>(null)
  const [correctAnswer, setCorrectAnswer] = useState<unknown>(null)

  useEffect(() => {
    fetch(`/api/exercises/${id}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.exercise) {
          const ex: ExerciseData = data.exercise
          setExercise(ex)
          setForm({
            titleRu: ex.titleRu ?? "",
            instructions: ex.instructions ?? "",
            explanation: ex.explanation ?? "",
            level: ex.level as "ZERO" | "ALEF" | "ALEF_PLUS" | "BET" | "GIMEL" | "DALET" | "HE",
            durationSeconds: ex.durationSeconds ?? 60,
          })
          setContent(ex.content)
          setCorrectAnswer(ex.correctAnswer)
        }
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [id])

  async function handleSave() {
    setSaving(true)
    const result = await updateExercise(id, {
      titleRu: form.titleRu || undefined,
      instructions: form.instructions || undefined,
      explanation: form.explanation || undefined,
      level: form.level,
      durationSeconds: form.durationSeconds,
      content: content ?? undefined,
      correctAnswer: correctAnswer ?? undefined,
    })
    if (result.success) {
      toast.success("Сохранено")
    } else {
      toast.error(result.error ?? "Ошибка")
    }
    setSaving(false)
  }

  const backHref = exercise?.lessonId
    ? `/teacher/lessons/${exercise.lessonId}`
    : exercise?.practiceSection ? `/teacher/practice?section=${exercise.practiceSection}` : "/teacher/exercises"

  async function handleDelete() {
    if (!confirm("Удалить упражнение? Это действие необратимо.")) return
    const result = await deleteExercise(id)
    if (result.success) {
      toast.success("Удалено")
      router.push(backHref)
    } else {
      toast.error(result.error ?? "Ошибка")
    }
  }

  if (loading) return <div className="p-6 text-muted-foreground">Загрузка...</div>
  if (!exercise) return <div className="p-6 text-muted-foreground">Упражнение не найдено</div>

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="mb-6">
        <Link href={backHref}>
          <Button variant="ghost" size="sm" className="mb-3 -ms-2">
            <ArrowLeft className="w-4 h-4 me-2 rtl:-scale-x-100" />
            Назад
          </Button>
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-3">
          <div>
            <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Редактировать упражнение</h1>
            <p className="text-muted-foreground text-small mt-1">{EXERCISE_TYPE_LABELS[exercise.type as ExerciseType]}</p>
          </div>
          <Button variant="outline" size="sm" onClick={handleDelete} className="text-red-600 hover:text-red-700 hover:border-red-300">
            <Trash2 className="w-4 h-4 me-1" />
            Удалить
          </Button>
        </div>
      </div>

      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Уровень</Label>
            <select aria-label="Уровень"
              value={form.level}
              onChange={(e) => setForm((f) => ({ ...f, level: e.target.value as typeof f.level }))}
              className="w-full px-3 py-2 border border-input bg-background rounded-chip text-small focus:outline-none"
            >
              {HEBREW_LEVELS.map((l) => <option key={l} value={l}>{getLevelLabel(l, "ru")}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Время (сек)</Label>
            <Input aria-label="Время (сек)" type="number" min={10} max={600} value={form.durationSeconds}
              onChange={(e) => setForm((f) => ({ ...f, durationSeconds: parseInt(e.target.value) || 60 }))} />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Название (необязательно)</Label>
          <Input value={form.titleRu} onChange={(e) => setForm((f) => ({ ...f, titleRu: e.target.value }))} placeholder="Без названия" />
        </div>
        <div className="space-y-1.5">
          <Label>Инструкция для ученика</Label>
          <Input aria-label="Инструкция для ученика" value={form.instructions} onChange={(e) => setForm((f) => ({ ...f, instructions: e.target.value }))} />
        </div>
        <div className="space-y-1.5">
          <Label>Пояснение (показывается после ответа)</Label>
          <Input aria-label="Пояснение (показывается после ответа)" value={form.explanation} onChange={(e) => setForm((f) => ({ ...f, explanation: e.target.value }))} />
        </div>

        <div className="pt-2 border-t border-border">
          <p className="text-small font-medium text-foreground mb-4">Содержание упражнения</p>
          <ExerciseContentEditor
            type={exercise.type as ExerciseType}
            initialContent={content}
            initialAnswer={correctAnswer}
            onChange={({ content: c, correctAnswer: ca }) => { setContent(c); setCorrectAnswer(ca) }}
          />
        </div>

        <Button onClick={handleSave} disabled={saving}>
          {saving && <Loader2 className="w-4 h-4 me-2 animate-spin" />}
          Сохранить изменения
        </Button>
      </div>
    </div>
  )
}
