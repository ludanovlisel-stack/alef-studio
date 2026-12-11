"use client"

import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createExercise } from "@/server/actions/exercises"
import { toast } from "sonner"
import { HEBREW_LEVELS, getLevelLabel } from "@/lib/utils"
import { EXERCISE_TYPE_LABELS } from "@/types/exercise"
import type { ExerciseType } from "@/types/exercise"
import { ArrowLeft, Loader2 } from "lucide-react"
import Link from "next/link"
import ExerciseContentEditor from "@/components/exercise/ExerciseContentEditor"
import { isPracticeTaskSection, PRACTICE_META } from "@/lib/practice"

// «Произношение» (SPEAK) has no editor and no place in the database yet: it is not offered
const EXERCISE_TYPES = (Object.entries(EXERCISE_TYPE_LABELS) as [ExerciseType, string][]).filter(([t]) => t !== "SPEAK")

export default function NewExercisePage() {
  const router = useRouter()
  const params = useSearchParams()
  const lessonId = params.get("lessonId") ?? undefined
  const sectionParam = params.get("section")
  const practiceSection = isPracticeTaskSection(sectionParam) ? sectionParam : undefined
  const backHref = lessonId ? `/teacher/lessons/${lessonId}` : practiceSection ? `/teacher/practice?section=${practiceSection}` : "/teacher/exercises"

  const [step, setStep] = useState<"meta" | "content">("meta")
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    type: "SINGLE_CHOICE" as ExerciseType,
    level: "ZERO" as const,
    titleRu: "",
    instructions: "",
    explanation: "",
    durationSeconds: 60,
  })
  const [content, setContent] = useState<unknown>(null)
  const [correctAnswer, setCorrectAnswer] = useState<unknown>(null)

  async function handleSave() {
    if (!content || !correctAnswer) {
      toast.error("Заполните содержание упражнения")
      return
    }
    setLoading(true)
    const result = await createExercise({
      lessonId,
      type: form.type,
      level: form.level,
      titleRu: form.titleRu || undefined,
      instructions: form.instructions || undefined,
      explanation: form.explanation || undefined,
      durationSeconds: form.durationSeconds,
      content,
      correctAnswer,
      practiceSection,
    })

    if (result.success) {
      toast.success("Упражнение создано")
      router.push(backHref)
    } else {
      toast.error(result.error ?? "Ошибка")
      setLoading(false)
    }
  }

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="mb-6">
        <Link href={backHref}>
          <Button variant="ghost" size="sm" className="mb-3 -ms-2">
            <ArrowLeft className="w-4 h-4 me-2 rtl:-scale-x-100" />
            Назад
          </Button>
        </Link>
        <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">{practiceSection ? "Новое задание для практики" : "Новое упражнение"}</h1>
        {practiceSection && (
          <p className="mt-1 text-small text-muted-foreground">
            Раздел «{PRACTICE_META[practiceSection].title}» {PRACTICE_META[practiceSection].emoji} — ученики увидят его в «Практике»
          </p>
        )}
      </div>

      {step === "meta" && (
        <div className="space-y-5">
          <div className="space-y-2">
            <Label>Тип упражнения</Label>
            <div className="grid grid-cols-2 gap-2">
              {EXERCISE_TYPES.map(([type, label]) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, type }))}
                  className={`text-start px-3 py-2.5 rounded-chip border text-small transition-colors ${
                    form.type === type
                      ? "border-primary bg-primary/5 font-medium"
                      : "border-border hover:border-primary/40"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="level">Уровень</Label>
              <select
                id="level"
                value={form.level}
                onChange={(e) => setForm((f) => ({ ...f, level: e.target.value as typeof f.level }))}
                className="w-full px-3 py-2 border border-input bg-background rounded-chip text-small focus:outline-none focus:ring-1 focus:ring-ring"
              >
                {HEBREW_LEVELS.map((l) => (
                  <option key={l} value={l}>{getLevelLabel(l, "ru")}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="dur">Время (сек)</Label>
              <Input
                id="dur"
                type="number"
                min={10}
                max={600}
                value={form.durationSeconds}
                onChange={(e) => setForm((f) => ({ ...f, durationSeconds: parseInt(e.target.value) || 60 }))}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="titleRu">Название (необязательно)</Label>
            <Input
              id="titleRu"
              value={form.titleRu}
              onChange={(e) => setForm((f) => ({ ...f, titleRu: e.target.value }))}
              placeholder="Называть необязательно"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="instructions">Инструкция для ученика</Label>
            <Input
              id="instructions"
              value={form.instructions}
              onChange={(e) => setForm((f) => ({ ...f, instructions: e.target.value }))}
              placeholder="Выберите правильный ответ..."
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="explanation">Пояснение (показывается после ответа)</Label>
            <Input
              id="explanation"
              value={form.explanation}
              onChange={(e) => setForm((f) => ({ ...f, explanation: e.target.value }))}
              placeholder="Объяснение правила..."
            />
          </div>

          <Button onClick={() => setStep("content")}>
            Далее — добавить содержание
          </Button>
        </div>
      )}

      {step === "content" && (
        <div className="space-y-5">
          <div className="bg-muted/40 rounded-chip p-3 text-small flex items-center gap-2">
            <span className="font-medium">{EXERCISE_TYPE_LABELS[form.type]}</span>
            <span className="text-muted-foreground">· {getLevelLabel(form.level, "ru")}</span>
            <button
              type="button"
              onClick={() => setStep("meta")}
              className="ms-auto text-label text-primary hover:underline"
            >
              Изменить
            </button>
          </div>

          <ExerciseContentEditor
            type={form.type}
            onChange={({ content: c, correctAnswer: ca }) => {
              setContent(c)
              setCorrectAnswer(ca)
            }}
          />

          <div className="flex gap-3">
            <Button onClick={handleSave} disabled={loading || !content}>
              {loading && <Loader2 className="w-4 h-4 me-2 animate-spin" />}
              Сохранить упражнение
            </Button>
            <Button variant="outline" onClick={() => setStep("meta")}>
              Назад
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
