"use client"

import { useState, useTransition } from "react"
import { assignLessonToStudent, unassignLessonFromStudent, reorderStudentLessons } from "@/server/actions/lessons"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { getLevelLabel } from "@/lib/utils"
import { Plus, Trash2, ChevronDown, ChevronUp, ArrowUp, ArrowDown } from "lucide-react"

type Level = "ZERO" | "ALEF" | "ALEF_PLUS" | "BET" | "GIMEL" | "DALET" | "HE" | "YAEL"

interface Lesson {
  id: string
  titleRu: string
  level: Level
  status: string
}

interface Assignment {
  id: string
  lessonId: string
  position: number
  lesson: Lesson
}

interface Props {
  studentId: string
  allLessons: Lesson[]
  assignments: Assignment[]
}

export function LessonAssignPanel({ studentId, allLessons, assignments: initialAssignments }: Props) {
  const [assignments, setAssignments] = useState(initialAssignments)
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()

  const assignedIds = new Set(assignments.map((a) => a.lessonId))
  const available = allLessons.filter((l) => !assignedIds.has(l.id))

  function handleAssign(lesson: Lesson) {
    startTransition(async () => {
      const res = await assignLessonToStudent(studentId, lesson.id)
      if (res.success) {
        setAssignments((prev) => [
          ...prev,
          { id: "", lessonId: lesson.id, position: prev.length + 1, lesson },
        ])
        toast.success(`Урок «${lesson.titleRu}» назначен`)
      } else {
        toast.error(res.error ?? "Ошибка")
      }
    })
  }

  function handleRemove(lessonId: string, titleRu: string) {
    startTransition(async () => {
      const res = await unassignLessonFromStudent(studentId, lessonId)
      if (res.success) {
        setAssignments((prev) => prev.filter((a) => a.lessonId !== lessonId))
        toast.success(`Урок «${titleRu}» убран`)
      } else {
        toast.error(res.error ?? "Ошибка")
      }
    })
  }

  // Swap with the neighbour and save at once; on failure the old order comes back
  function handleMove(idx: number, dir: -1 | 1) {
    const to = idx + dir
    if (to < 0 || to >= assignments.length) return
    const before = assignments
    const next = [...assignments]
    ;[next[idx], next[to]] = [next[to], next[idx]]
    setAssignments(next)
    startTransition(async () => {
      const res = await reorderStudentLessons(studentId, next.map((a) => a.lessonId))
      if (!res.success) {
        setAssignments(before)
        toast.error(res.error ?? "Не удалось сохранить порядок")
      }
    })
  }

  return (
    <div className="bg-card border rounded-card p-5">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-small font-semibold text-foreground">Уроки ученика</h2>
          <p className="text-label text-muted-foreground mt-0.5">
            {assignments.length} назначено{assignments.length > 1 ? " · порядок меняется стрелками ↑↓" : ""}
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setOpen((v) => !v)}
          className="rounded-card text-label gap-1"
        >
          {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          {open ? "Скрыть" : "Добавить урок"}
        </Button>
      </div>

      {/* Assigned list */}
      {assignments.length > 0 ? (
        <div className="space-y-1.5 mb-3">
          {assignments.map((a, idx) => (
            <div key={a.lessonId} className="flex items-center gap-2 p-2 rounded-chip bg-muted/40">
              <div className="flex flex-col shrink-0">
                <button
                  type="button"
                  onClick={() => handleMove(idx, -1)}
                  disabled={idx === 0}
                  aria-label="Поднять урок выше"
                  title="Выше"
                  className="p-0.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-25 disabled:hover:bg-transparent"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMove(idx, 1)}
                  disabled={idx === assignments.length - 1}
                  aria-label="Опустить урок ниже"
                  title="Ниже"
                  className="p-0.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-25 disabled:hover:bg-transparent"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>
              <span className="text-label text-muted-foreground w-5 text-center font-mono shrink-0">{idx + 1}</span>
              <span className="flex-1 text-small truncate">{a.lesson.titleRu}</span>
              <Badge variant="secondary" className="text-label shrink-0">
                {getLevelLabel(a.lesson.level, "ru")}
              </Badge>
              {a.lesson.status !== "PUBLISHED" && (
                <Badge variant="outline" className="text-label text-orange-600 border-orange-200 shrink-0" title="Ученик этот урок не видит">
                  {a.lesson.status === "ARCHIVED" ? "в архиве" : "черновик"}
                </Badge>
              )}
              <button
                onClick={() => handleRemove(a.lessonId, a.lesson.titleRu)}
                disabled={pending}
                className="text-muted-foreground hover:text-destructive transition-colors shrink-0"
                title="Убрать урок"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-small text-muted-foreground mb-3">Уроков пока не назначено</p>
      )}

      {/* Add panel */}
      {open && (
        <div className="border border-dashed rounded-card p-3 space-y-1.5">
          <p className="text-label text-muted-foreground mb-2">Выберите урок для добавления:</p>
          {available.length === 0 ? (
            <p className="text-small text-muted-foreground">Все уроки уже назначены</p>
          ) : (
            available.map((lesson) => (
              <div key={lesson.id} className="flex items-center gap-2 p-2 rounded-chip hover:bg-muted/40">
                <div className="flex-1 min-w-0">
                  <p className="text-small truncate">{lesson.titleRu}</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <Badge variant="secondary" className="text-label">{getLevelLabel(lesson.level, "ru")}</Badge>
                    {lesson.status !== "PUBLISHED" && (
                      <span className="text-label text-orange-500">{lesson.status === "ARCHIVED" ? "в архиве" : "черновик"} — ученик не увидит</span>
                    )}
                  </div>
                </div>
                <Button aria-label="Назначить урок"
                  size="sm"
                  variant="outline"
                  onClick={() => handleAssign(lesson)}
                  disabled={pending}
                  className="shrink-0 rounded-chip h-7 px-2"
                >
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
