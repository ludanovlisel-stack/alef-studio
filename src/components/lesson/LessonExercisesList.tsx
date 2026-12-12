"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { deleteExercise } from "@/server/actions/exercises"
import { EXERCISE_TYPE_LABELS } from "@/types/exercise"
import type { ExerciseType } from "@/types/exercise"
import { getLevelLabel } from "@/lib/utils"
import { toast } from "sonner"
import { Plus, Pencil, Trash2, GripVertical, ChevronDown, ChevronUp } from "lucide-react"
import { Badge } from "@/components/ui/badge"

interface Exercise {
  id: string
  type: ExerciseType
  level: string
  titleRu: string | null
  instructions: string | null
  sortOrder: number
}

interface Props {
  lessonId: string
  initialExercises: Exercise[]
}

export default function LessonExercisesList({ lessonId, initialExercises }: Props) {
  const router = useRouter()
  const [exercises, setExercises] = useState(initialExercises)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleDelete(id: string) {
    startTransition(async () => {
      const result = await deleteExercise(id)
      if (result.success) {
        setExercises((prev) => prev.filter((e) => e.id !== id))
        toast.success("Упражнение удалено")
      } else {
        toast.error("Ошибка удаления")
      }
      setConfirmDelete(null)
    })
  }

  return (
    <div className="bg-card border rounded-card overflow-hidden mt-6">
      <div className="px-5 py-4 border-b flex items-center justify-between">
        <div>
          <h2 className="text-small font-semibold text-foreground">Упражнения</h2>
          <p className="text-label text-muted-foreground mt-0.5">
            {exercises.length > 0 ? `${exercises.length} упражнений` : "Упражнений нет"}
          </p>
        </div>
        <Link
          href={`/teacher/exercises/new?lessonId=${lessonId}`}
          className="inline-flex items-center gap-1.5 text-small px-3 py-1.5 bg-primary text-primary-foreground rounded-chip hover:bg-primary/90 transition-colors font-medium"
        >
          <Plus className="w-4 h-4" />
          Добавить
        </Link>
      </div>

      {exercises.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-small text-muted-foreground">Нет упражнений — добавьте первое</p>
          <Link
            href={`/teacher/exercises/new?lessonId=${lessonId}`}
            className="inline-flex items-center gap-1.5 text-small text-primary hover:underline mt-2"
          >
            <Plus className="w-3.5 h-3.5" /> Создать упражнение
          </Link>
        </div>
      ) : (
        <div className="divide-y divide-border">
          {exercises.map((ex, idx) => (
            <div key={ex.id} className="flex items-center gap-3 px-5 py-3 hover:bg-muted/20 group">
              <GripVertical className="w-4 h-4 text-muted-foreground/40 shrink-0" />
              <div className="w-6 h-6 rounded-full bg-muted text-muted-foreground text-label flex items-center justify-center font-medium shrink-0">
                {idx + 1}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="outline" className="text-label shrink-0">
                    {EXERCISE_TYPE_LABELS[ex.type] ?? ex.type}
                  </Badge>
                  <Badge variant="secondary" className="text-label shrink-0">
                    {getLevelLabel(ex.level)}
                  </Badge>
                </div>
                <p className="text-small font-medium text-foreground truncate mt-0.5">
                  {ex.titleRu ?? "Без названия"}
                </p>
                {ex.instructions && (
                  <p className="text-label text-muted-foreground line-clamp-1">{ex.instructions}</p>
                )}
              </div>
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                <Link aria-label="Изменить упражнение"
                  href={`/teacher/exercises/${ex.id}`}
                  className="p-1.5 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </Link>
                {confirmDelete === ex.id ? (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleDelete(ex.id)}
                      disabled={isPending}
                      className="text-label px-2 py-1 bg-destructive text-destructive-foreground rounded hover:bg-destructive/90 transition-colors"
                    >
                      Удалить
                    </button>
                    <button
                      onClick={() => setConfirmDelete(null)}
                      className="text-label px-2 py-1 rounded border hover:bg-muted transition-colors"
                    >
                      Отмена
                    </button>
                  </div>
                ) : (
                  <button aria-label="Удалить упражнение"
                    onClick={() => setConfirmDelete(ex.id)}
                    className="p-1.5 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
