"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { createHomework, generateHomeworkDraft, getStudentLessonsForHomework } from "@/server/actions/homework"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"
import { Loader2, ChevronLeft, Sparkles, Eye, EyeOff, Trash2, RefreshCw } from "lucide-react"
import Link from "next/link"
import { getLevelLabel } from "@/lib/utils"
import ExerciseEngine from "@/components/exercise/ExerciseEngine"
import { EXERCISE_TYPE_LABELS, type ExerciseType } from "@/types/exercise"
import type { HomeworkLessonOption } from "@/server/services/homework-gen"
import { homeworkExerciseData, type HomeworkDraftExercise } from "@/lib/homework-exercises"

interface Props {
  students: { id: string; name: string }[]
  lessons: { id: string; titleRu: string; level: string }[]
  initialStudentId?: string
}

const passedDate = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" })

export function NewHomeworkForm({ students, lessons, initialStudentId }: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    studentId: students.find((s) => s.id === initialStudentId)?.id ?? students[0]?.id ?? "",
    title: "",
    instructions: "",
    lessonId: "",
    dueDate: "",
  })

  // AI draft from the student's lessons
  const [studentLessons, setStudentLessons] = useState<HomeworkLessonOption[] | null>(null)
  const [level, setLevel] = useState("ALEF")
  const [chosen, setChosen] = useState<string[]>([])
  const [generating, setGenerating] = useState(false)
  const [exercises, setExercises] = useState<HomeworkDraftExercise[]>([])
  const [open, setOpen] = useState<string | null>(null)

  useEffect(() => {
    if (!form.studentId) return
    let alive = true
    getStudentLessonsForHomework(form.studentId).then((res) => {
      if (!alive) return
      const list = res?.lessons ?? []
      setStudentLessons(list)
      setLevel(res?.level ?? "ALEF")
      // The two latest passed lessons; if none is marked passed, the first two in the list
      const passed = list.filter((l) => l.passedAt)
      setChosen((passed.length ? passed : list).slice(0, 2).map((l) => l.id))
    })
    return () => { alive = false }
  }, [form.studentId])

  function set(key: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function changeStudent(id: string) {
    set("studentId", id)
    setStudentLessons(null)
    setExercises([])
  }

  function toggle(id: string) {
    setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))
  }

  async function generate() {
    if (!chosen.length) {
      toast.error("Отметьте хотя бы один урок")
      return
    }
    setGenerating(true)
    setOpen(null)
    const res = await generateHomeworkDraft(form.studentId, chosen)
    setGenerating(false)
    if (!res.success) {
      toast.error(res.error)
      return
    }
    setExercises(res.data.exercises)
    setForm((prev) => ({
      ...prev,
      title: res.data.title,
      instructions: res.data.instructions,
      lessonId: lessons.some((l) => l.id === chosen[0]) ? chosen[0] : prev.lessonId,
    }))
    toast.success("Задание готово — посмотрите и отправьте")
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
      exercises: exercises.length ? exercises : undefined,
    })
    setLoading(false)
    if (res.success) {
      toast.success("Задание отправлено ученику")
      router.push("/teacher/homework")
    } else {
      toast.error(res.error)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Back */}
      <Link href="/teacher/homework" className="inline-flex items-center gap-1 text-small text-muted-foreground hover:text-foreground transition-colors">
        <ChevronLeft className="w-4 h-4 rtl:-scale-x-100" /> Назад
      </Link>

      <div className="bg-card border rounded-card p-5 space-y-4">
        {/* Student */}
        <div className="space-y-1.5">
          <Label htmlFor="student">Ученик</Label>
          <select
            id="student"
            value={form.studentId}
            onChange={(e) => changeStudent(e.target.value)}
            className="w-full border border-border rounded-chip px-3 py-2 text-small bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* AI draft */}
      <div className="bg-card border border-primary/30 rounded-card p-5 space-y-4">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            <h2 className="text-body font-semibold">Составить с ИИ по пройденным урокам</h2>
          </div>
          <p className="text-small text-muted-foreground mt-1">
            Отметьте уроки — ИИ составит упражнения на повторение (они проверяются сами) и небольшое письменное задание.
            Вы всё посмотрите и поправите перед отправкой.
          </p>
        </div>

        {studentLessons === null ? (
          <div className="flex items-center gap-2 text-small text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Загружаю уроки ученика…</div>
        ) : studentLessons.length === 0 ? (
          <p className="text-small text-muted-foreground">У этого ученика пока нет назначенных уроков.</p>
        ) : (
          <div className="max-h-64 overflow-y-auto space-y-1 border border-border rounded-chip p-2">
            {studentLessons.map((l) => (
              <label key={l.id} className="flex items-center gap-3 px-2 py-1.5 rounded hover:bg-muted/50 cursor-pointer text-small">
                <input type="checkbox" checked={chosen.includes(l.id)} onChange={() => toggle(l.id)} className="w-4 h-4 accent-primary" />
                <span className="flex-1 min-w-0">{l.titleRu} <span className="text-muted-foreground">({getLevelLabel(l.level, "ru")})</span></span>
                {l.passedAt
                  ? <span className="text-label text-green-700 shrink-0">пройден {passedDate.format(new Date(l.passedAt))}</span>
                  : <span className="text-label text-muted-foreground shrink-0">не пройден</span>}
              </label>
            ))}
          </div>
        )}

        {studentLessons && studentLessons.length > 0 && (
          <Button type="button" onClick={generate} disabled={generating || !chosen.length} variant={exercises.length ? "outline" : "default"}>
            {generating ? <Loader2 className="w-4 h-4 me-2 animate-spin" /> : exercises.length ? <RefreshCw className="w-4 h-4 me-2" /> : <Sparkles className="w-4 h-4 me-2" />}
            {generating ? "Составляю задание… (около минуты)" : exercises.length ? "Составить заново" : "Составить задание"}
          </Button>
        )}

        {exercises.length > 0 && (
          <div className="space-y-2">
            <p className="text-small font-medium">Упражнения ({exercises.length}) — проверяются автоматически</p>
            {exercises.map((ex, i) => (
              <div key={ex.key} className="border border-border rounded-chip">
                <div className="flex items-center gap-2 px-3 py-2">
                  <span className="text-label text-muted-foreground w-5">{i + 1}.</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-small truncate">{ex.titleRu}</p>
                    <p className="text-label text-muted-foreground">{EXERCISE_TYPE_LABELS[ex.type as ExerciseType] ?? ex.type}</p>
                  </div>
                  <button type="button" onClick={() => setOpen(open === ex.key ? null : ex.key)}
                    className="p-1.5 rounded text-muted-foreground hover:text-foreground" title="Посмотреть" aria-label="Посмотреть упражнение">
                    {open === ex.key ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  <button type="button" onClick={() => setExercises(exercises.filter((x) => x.key !== ex.key))}
                    className="p-1.5 rounded text-muted-foreground hover:text-destructive" title="Убрать" aria-label="Убрать упражнение">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                {open === ex.key && (
                  <div className="p-2 border-t border-border">
                    <ExerciseEngine exercise={homeworkExerciseData(ex, level)} isPreview localCheck />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-card border rounded-card p-5 space-y-4">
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
          <Label htmlFor="instructions">{exercises.length ? "Письменное задание (ученик отвечает текстом)" : "Инструкция"}</Label>
          <textarea
            id="instructions"
            rows={4}
            placeholder="Опишите что нужно сделать..."
            value={form.instructions}
            onChange={(e) => set("instructions", e.target.value)}
            className="w-full border border-border rounded-chip px-3 py-2 text-small bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 resize-y"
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
              className="w-full border border-border rounded-chip px-3 py-2 text-small bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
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
        <Button type="submit" disabled={loading || generating} className="flex-1">
          {loading && <Loader2 className="w-4 h-4 me-2 animate-spin" />}
          {exercises.length ? "Отправить задание ученику" : "Создать задание"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push("/teacher/homework")}>
          Отмена
        </Button>
      </div>
    </form>
  )
}
