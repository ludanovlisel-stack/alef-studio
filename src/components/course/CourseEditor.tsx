"use client"

import { useState, useTransition, useRef } from "react"
import { useRouter } from "next/navigation"
import {
  updateCourse,
  publishCourse,
  unpublishCourse,
  deleteCourse,
  addLessonToCourse,
  removeLessonFromCourse,
  reorderCourseLessons,
} from "@/server/actions/courses"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { getLevelLabel } from "@/lib/utils"
import {
  BookOpen,
  Trash2,
  Globe,
  EyeOff,
  Plus,
  GripVertical,
  Clock,
  Edit3,
  ArrowUp,
  ArrowDown,
} from "lucide-react"
import Link from "next/link"
import { toast } from "sonner"

const LEVELS = [
  { value: "ZERO", label: "А0" },
  { value: "ALEF", label: "Алеф" },
  { value: "ALEF_PLUS", label: "Алеф+" },
  { value: "BET", label: "Бет" },
  { value: "GIMEL", label: "Гимель" },
  { value: "DALET", label: "Далет" },
  { value: "HE", label: "Хе" },
]

interface CourseLesson {
  id: string
  position: number
  lesson: {
    id: string
    titleRu: string
    titleHe?: string | null
    level: string
    status: string
    durationMinutes: number
  }
}

interface AvailableLesson {
  id: string
  titleRu: string
  level: string
  status: string
}

interface CourseData {
  id: string
  titleRu: string
  titleHe: string
  descriptionRu: string
  level: string
  isPublished: boolean
}

interface Props {
  course: CourseData
  courseLessons: CourseLesson[]
  availableLessons: AvailableLesson[]
}

export default function CourseEditor({ course, courseLessons, availableLessons }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [showAddLesson, setShowAddLesson] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [removingId, setRemovingId] = useState<string | null>(null)
  const [addingId, setAddingId] = useState<string | null>(null)
  const [localLessons, setLocalLessons] = useState(courseLessons)
  const dragIndexRef = useRef<number | null>(null)

  // ── Save settings ────────────────────────────────────────────────────────────
  function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    startTransition(async () => {
      const result = await updateCourse(course.id, fd)
      if (result.success) toast.success("Сохранено")
      else toast.error(result.error)
    })
  }

  // ── Publish / Unpublish ───────────────────────────────────────────────────────
  function handlePublish() {
    startTransition(async () => {
      const fn = course.isPublished ? unpublishCourse : publishCourse
      const result = await fn(course.id)
      if (result.success) {
        toast.success(course.isPublished ? "Курс снят с публикации" : "Курс опубликован")
        router.refresh()
      } else {
        toast.error(result.error)
      }
    })
  }

  // ── Delete ────────────────────────────────────────────────────────────────────
  function handleDelete() {
    if (!confirmDelete) { setConfirmDelete(true); return }
    startTransition(async () => {
      const result = await deleteCourse(course.id)
      if (result.success) {
        toast.success("Курс удалён")
        router.push("/teacher/courses")
      } else {
        toast.error(result.error)
      }
    })
  }

  // ── Drag-and-drop reorder ─────────────────────────────────────────────────────
  function handleDragStart(idx: number) {
    dragIndexRef.current = idx
  }

  function handleDragOver(e: React.DragEvent, idx: number) {
    e.preventDefault()
    const from = dragIndexRef.current
    if (from === null || from === idx) return
    const updated = [...localLessons]
    const [item] = updated.splice(from, 1)
    updated.splice(idx, 0, item)
    dragIndexRef.current = idx
    setLocalLessons(updated)
  }

  function saveOrder(next: CourseLesson[], before: CourseLesson[]) {
    startTransition(async () => {
      const result = await reorderCourseLessons(course.id, next.map((lp) => lp.lesson.id))
      if (!result.success) {
        setLocalLessons(before)
        toast.error("Не удалось сохранить порядок уроков")
      }
    })
  }

  function handleDragEnd() {
    dragIndexRef.current = null
    saveOrder(localLessons, courseLessons)
  }

  // ── Arrows: work on phones too, where dragging does not ──────────────────────
  function moveLesson(idx: number, dir: -1 | 1) {
    const to = idx + dir
    if (to < 0 || to >= localLessons.length) return
    const before = localLessons
    const next = [...localLessons]
    ;[next[idx], next[to]] = [next[to], next[idx]]
    setLocalLessons(next)
    saveOrder(next, before)
  }

  // ── Add lesson ────────────────────────────────────────────────────────────────
  function handleAddLesson(lessonId: string) {
    setAddingId(lessonId)
    startTransition(async () => {
      const result = await addLessonToCourse(course.id, lessonId)
      setAddingId(null)
      if (result.success) {
        toast.success("Урок добавлен")
        setShowAddLesson(false)
        router.refresh()
      } else {
        toast.error(result.error)
      }
    })
  }

  // ── Remove lesson ─────────────────────────────────────────────────────────────
  function handleRemoveLesson(lessonId: string) {
    setRemovingId(lessonId)
    startTransition(async () => {
      const result = await removeLessonFromCourse(course.id, lessonId)
      setRemovingId(null)
      if (result.success) {
        toast.success("Урок удалён из курса")
        setLocalLessons((prev) => prev.filter((lp) => lp.lesson.id !== lessonId))
        router.refresh()
      } else {
        toast.error(result.error)
      }
    })
  }

  return (
    <div className="space-y-8">
      {/* ── Settings ─────────────────────────────────────────────────────────── */}
      <section className="bg-card border border-border rounded-xl p-5">
        <h2 className="text-base font-semibold mb-4">Настройки курса</h2>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <Label htmlFor="titleRu">Название (рус) *</Label>
            <Input id="titleRu" name="titleRu" defaultValue={course.titleRu} className="mt-1.5" required />
          </div>
          <div>
            <Label htmlFor="titleHe">Название на иврите</Label>
            <Input id="titleHe" name="titleHe" defaultValue={course.titleHe} className="mt-1.5 text-right" dir="rtl" />
          </div>
          <div>
            <Label htmlFor="level">Уровень</Label>
            <select
              id="level"
              name="level"
              defaultValue={course.level}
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
              defaultValue={course.descriptionRu}
              rows={3}
              className="mt-1.5 w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div className="flex gap-3 pt-1">
            <Button type="submit" disabled={isPending}>Сохранить</Button>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={handlePublish}
            >
              {course.isPublished ? (
                <><EyeOff className="w-4 h-4 mr-2" />Снять с публикации</>
              ) : (
                <><Globe className="w-4 h-4 mr-2" />Опубликовать</>
              )}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className={confirmDelete ? "text-destructive hover:text-destructive" : "text-muted-foreground hover:text-destructive"}
              disabled={isPending}
              onClick={handleDelete}
            >
              <Trash2 className="w-4 h-4 mr-2" />
              {confirmDelete ? "Подтвердить удаление" : "Удалить"}
            </Button>
          </div>
        </form>
      </section>

      {/* ── Lessons in course ────────────────────────────────────────────────── */}
      <section>
        <div className="flex items-center justify-between gap-3 mb-3">
          <div>
          <h2 className="text-base font-semibold">
            Уроки курса
            <span className="ml-2 text-sm font-normal text-muted-foreground">({courseLessons.length})</span>
          </h2>
          {localLessons.length > 1 && (
            <p className="text-xs text-muted-foreground mt-0.5">Порядок меняется стрелками ↑↓ или перетаскиванием и сохраняется сразу</p>
          )}
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowAddLesson((v) => !v)}
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Добавить урок
          </Button>
        </div>

        {/* Add lesson panel */}
        {showAddLesson && (
          <div className="mb-4 p-4 bg-muted/50 border border-border rounded-xl">
            <p className="text-sm font-medium mb-3">Выберите урок для добавления:</p>
            {availableLessons.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Нет доступных опубликованных уроков.{" "}
                <Link href="/teacher/lessons/new" className="underline">Создать урок</Link>
              </p>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {availableLessons.map((lesson) => (
                  <div
                    key={lesson.id}
                    className="flex items-center justify-between gap-3 px-3 py-2 bg-card border border-border rounded-lg"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Badge variant="outline" className="text-xs shrink-0">
                        {getLevelLabel(lesson.level, "ru")}
                      </Badge>
                      <span className="text-sm truncate">{lesson.titleRu}</span>
                    </div>
                    <Button aria-label="Добавить урок в курс"
                      size="sm"
                      variant="outline"
                      disabled={isPending && addingId === lesson.id}
                      onClick={() => handleAddLesson(lesson.id)}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Course lessons list */}
        {localLessons.length === 0 ? (
          <div className="text-center py-12 border-2 border-dashed border-border rounded-xl">
            <BookOpen className="w-10 h-10 mx-auto mb-3 text-muted-foreground opacity-40" />
            <p className="text-sm text-muted-foreground">
              В курсе пока нет уроков.<br />
              Нажмите «Добавить урок» выше.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {localLessons.map((lp, idx) => (
              <div
                key={lp.id}
                draggable
                onDragStart={() => handleDragStart(idx)}
                onDragOver={(e) => handleDragOver(e, idx)}
                onDragEnd={handleDragEnd}
                className="flex items-center gap-3 p-3 bg-card border border-border rounded-xl group hover:border-primary/40 transition-colors cursor-default"
              >
                <span className="hidden sm:inline text-muted-foreground/50 cursor-grab active:cursor-grabbing">
                  <GripVertical className="w-4 h-4" />
                </span>
                <div className="flex flex-col shrink-0">
                  <button
                    type="button"
                    onClick={() => moveLesson(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Поднять урок выше"
                    title="Выше"
                    className="p-0.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-25 disabled:hover:bg-transparent"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveLesson(idx, 1)}
                    disabled={idx === localLessons.length - 1}
                    aria-label="Опустить урок ниже"
                    title="Ниже"
                    className="p-0.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-25 disabled:hover:bg-transparent"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                </div>
                <span className="text-xs text-muted-foreground w-6 shrink-0 text-center font-mono">
                  {idx + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                    <Badge variant="outline" className="text-xs">
                      {getLevelLabel(lp.lesson.level, "ru")}
                    </Badge>
                    {lp.lesson.status === "DRAFT" && (
                      <span className="text-xs text-yellow-700 bg-yellow-100 px-1.5 py-0.5 rounded-full">Черновик</span>
                    )}
                  </div>
                  <p className="text-sm font-medium leading-tight">{lp.lesson.titleRu}</p>
                  {lp.lesson.titleHe && (
                    <p className="text-xs text-muted-foreground hebrew-text" dir="rtl">{lp.lesson.titleHe}</p>
                  )}
                </div>
                <span className="hidden sm:flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                  <Clock className="w-3.5 h-3.5" />
                  {lp.lesson.durationMinutes} мин
                </span>
                <div className="flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                  <Link href={`/teacher/lessons/${lp.lesson.id}`}>
                    <Button size="icon" variant="ghost" className="h-7 w-7" title="Редактировать урок">
                      <Edit3 className="w-3.5 h-3.5" />
                    </Button>
                  </Link>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 hover:text-destructive"
                    disabled={isPending && removingId === lp.lesson.id}
                    onClick={() => handleRemoveLesson(lp.lesson.id)}
                    title="Убрать из курса"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
