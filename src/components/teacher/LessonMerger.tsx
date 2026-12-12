"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { mergeLessons } from "@/server/actions/lessons"
import { Button } from "@/components/ui/button"
import { GitMerge, X } from "lucide-react"
import { getLevelLabel } from "@/lib/utils"

interface LessonItem {
  id: string
  titleRu: string
  level: string
  status: string
}

interface LessonMergerProps {
  lessons: LessonItem[]
}

export function LessonMerger({ lessons }: LessonMergerProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [newTitle, setNewTitle] = useState("")
  const [copyExercises, setCopyExercises] = useState(true)
  const [copyFlashcards, setCopyFlashcards] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function toggleLesson(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function handleClose() {
    setOpen(false)
    setSelectedIds(new Set())
    setNewTitle("")
    setError(null)
  }

  async function handleMerge() {
    if (selectedIds.size < 2) {
      setError("Выберите минимум 2 урока")
      return
    }
    if (!newTitle.trim()) {
      setError("Введите название нового урока")
      return
    }

    setError(null)
    setLoading(true)
    try {
      const result = await mergeLessons({
        lessonIds: Array.from(selectedIds),
        newTitle,
        copyExercises,
        copyFlashcards,
      })

      if (!result.success) {
        setError(result.error)
        return
      }

      router.push(`/teacher/lessons/${result.data.lessonId}`)
    } finally {
      setLoading(false)
    }
  }

  if (!open) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="rounded-card border-violet-200 text-violet-700 hover:bg-violet-50 hover:border-violet-300 shrink-0"
      >
        <GitMerge className="h-4 w-4" />
        Объединить
      </Button>
    )
  }

  return (
    <section aria-labelledby="merge-lessons-title" className="bg-violet-50 border border-violet-200 rounded-card p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GitMerge className="h-5 w-5 text-violet-600" />
          <h2 id="merge-lessons-title" className="font-semibold text-violet-900">Объединить уроки</h2>
        </div>
        <button aria-label="Закрыть"
          onClick={handleClose}
          className="p-1 rounded-chip text-violet-400 hover:text-violet-600 hover:bg-violet-100 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="text-small text-violet-700">
        Выберите уроки для объединения. Содержимое соединится в один новый черновик.
      </p>

      {/* Lesson checkboxes */}
      <div className="space-y-1.5 max-h-64 overflow-y-auto pe-1">
        {lessons.map((lesson) => (
          <label
            key={lesson.id}
            className="flex items-center gap-3 p-3 bg-white border rounded-card cursor-pointer hover:border-violet-300 transition-colors select-none"
          >
            <input
              type="checkbox"
              checked={selectedIds.has(lesson.id)}
              onChange={() => toggleLesson(lesson.id)}
              className="accent-violet-600 h-4 w-4 shrink-0"
            />
            <span className="text-small font-medium flex-1 truncate">{lesson.titleRu}</span>
            <span className="text-label text-muted-foreground shrink-0">{getLevelLabel(lesson.level, "ru")}</span>
          </label>
        ))}
      </div>

      {selectedIds.size > 0 && (
        <p className="text-label text-violet-600 font-medium">
          Выбрано: {selectedIds.size} урок{selectedIds.size === 1 ? "" : selectedIds.size < 5 ? "а" : "ов"}
        </p>
      )}

      {/* New title */}
      <div>
        <label className="block text-small font-medium text-violet-800 mb-1.5">
          Название нового урока
        </label>
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Например: Комбинированный урок"
          className="w-full px-3 py-2 text-small border border-violet-200 rounded-card focus:outline-none focus:ring-2 focus:ring-violet-400 bg-white"
        />
      </div>

      {/* Options */}
      <div className="flex flex-wrap gap-4">
        <label className="flex items-center gap-2 text-small cursor-pointer select-none">
          <input
            type="checkbox"
            checked={copyExercises}
            onChange={(e) => setCopyExercises(e.target.checked)}
            className="accent-violet-600 h-4 w-4"
          />
          Копировать упражнения
        </label>
        <label className="flex items-center gap-2 text-small cursor-pointer select-none">
          <input
            type="checkbox"
            checked={copyFlashcards}
            onChange={(e) => setCopyFlashcards(e.target.checked)}
            className="accent-violet-600 h-4 w-4"
          />
          Копировать карточки
        </label>
      </div>

      {error && <p className="text-small text-red-600">{error}</p>}

      <div className="flex gap-3">
        <Button
          onClick={handleMerge}
          disabled={loading || selectedIds.size < 2}
          className="bg-violet-600 hover:bg-violet-700 text-white rounded-card"
        >
          {loading
            ? "Объединяю..."
            : `Объединить${selectedIds.size > 1 ? ` (${selectedIds.size})` : ""}`}
        </Button>
        <Button variant="outline" onClick={handleClose} disabled={loading} className="rounded-card">
          Отмена
        </Button>
      </div>
    </section>
  )
}
