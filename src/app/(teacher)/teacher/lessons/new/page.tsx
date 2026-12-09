"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createLesson } from "@/server/actions/lessons"
import { getLessonWriters, getMaterialsForAI } from "@/server/actions/ai"
import { generateFullLessonSteps } from "@/lib/generate-lesson-client"
import { toast } from "sonner"
import { HEBREW_LEVELS, getLevelLabel, cn } from "@/lib/utils"
import { ArrowLeft, Loader2, Sparkles, PenLine, CheckCircle2, Circle, AlertCircle } from "lucide-react"
import Link from "next/link"

type Mode = "ai" | "manual"
type Level = (typeof HEBREW_LEVELS)[number]
type Material = { id: string; title: string; extractedText: string | null }

const STEPS = ["Текст урока", "Упражнения разных видов", "Словарные карточки"]

// Same look as the Input component (rounded, surface colour)
const inputClass =
  "w-full px-4 py-2 border border-line bg-surface rounded-card text-small placeholder:text-ink-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/20"

export default function NewLessonPage() {
  const router = useRouter()
  const [mode, setMode] = useState<Mode>("ai")
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    titleRu: "",
    titleHe: "",
    descriptionRu: "",
    level: "ZERO" as Level,
    durationMinutes: 60,
    tags: "",
  })
  const [topic, setTopic] = useState("")
  const [exCount, setExCount] = useState(10)
  const [fcCount, setFcCount] = useState(12)
  const [materials, setMaterials] = useState<Material[]>([])
  const [materialIds, setMaterialIds] = useState<string[]>([])

  // AI progress: which step runs (0–2), 3 when finished
  const [step, setStep] = useState(-1)
  const [failed, setFailed] = useState<{ lessonId: string; error: string } | null>(null)
  // Who writes the lesson text; ChatGPT only when its key is set
  const [writer, setWriter] = useState<"claude" | "chatgpt">("claude")
  const [chatgptReady, setChatgptReady] = useState(false)

  useEffect(() => {
    getMaterialsForAI().then((m) => setMaterials(m.filter((x) => x.extractedText))).catch(() => {})
    getLessonWriters().then((w) => setChatgptReady(w.chatgpt)).catch(() => {})
  }, [])

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }))

  async function create() {
    return createLesson({
      titleRu: form.titleRu.trim(),
      titleHe: form.titleHe || undefined,
      descriptionRu: form.descriptionRu || (mode === "ai" && topic.trim() ? topic.trim() : undefined),
      level: form.level,
      durationMinutes: form.durationMinutes,
      tags: form.tags ? form.tags.split(",").map((t) => t.trim()).filter(Boolean) : [],
    })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.titleRu.trim()) {
      toast.error("Введите название урока")
      return
    }
    setLoading(true)
    setFailed(null)
    const result = await create()
    const lessonId = result.success ? result.data?.lessonId : undefined
    if (!lessonId) {
      toast.error(result.error ?? "Ошибка")
      setLoading(false)
      return
    }
    if (mode === "manual") {
      toast.success("Урок создан")
      router.push(`/teacher/lessons/${lessonId}`)
      return
    }

    setStep(0)
    const materialContext = materials
      .filter((m) => materialIds.includes(m.id))
      .map((m) => m.extractedText)
      .join("\n\n---\n\n") || undefined
    try {
      const r = await generateFullLessonSteps(
        { lessonId, topic: topic.trim() || form.titleRu.trim(), level: form.level, exCount, fcCount, materialContext, writer },
        (_text, s) => setStep(s - 1),
      )
      setStep(3)
      toast.success(`Урок готов: ${r.exercisesCount} упражнений, ${r.flashcardsCount} карточек`)
      router.push(`/teacher/lessons/${lessonId}`)
    } catch (err) {
      setFailed({ lessonId, error: err instanceof Error ? err.message : "Ошибка генерации" })
      setLoading(false)
    }
  }

  const generating = mode === "ai" && step >= 0 && !failed

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <Link href="/teacher/lessons">
          <Button variant="ghost" size="sm" className="mb-4">
            <ArrowLeft className="w-4 h-4 mr-2 rtl:-scale-x-100" />
            К урокам
          </Button>
        </Link>
        <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Новый урок</h1>
        <p className="text-muted-foreground text-small mt-1">
          {mode === "ai"
            ? "ИИ напишет текст урока, упражнения разных видов и карточки — потом всё можно поправить в редакторе"
            : "Заполните основные данные, затем добавьте контент в редакторе"}
        </p>
      </div>

      {/* Mode switch */}
      <div className="grid grid-cols-2 gap-2 p-1 mb-6 bg-muted rounded-card">
        {([
          { value: "ai", label: "С помощью ИИ", icon: Sparkles },
          { value: "manual", label: "Вручную", icon: PenLine },
        ] as const).map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            disabled={loading}
            onClick={() => setMode(value)}
            className={cn(
              "flex items-center justify-center gap-2 py-2 rounded-chip text-small font-medium transition-colors",
              mode === value ? "lx-btn-sand" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {generating ? (
        <div className="border rounded-card p-6 bg-card space-y-4">
          <div className="flex items-center gap-2 font-medium">
            <Sparkles className="w-5 h-5 text-primary" />
            Создаю урок «{form.titleRu}»
          </div>
          <ul className="space-y-3">
            {STEPS.map((label, i) => (
              <li key={label} className="flex items-center gap-3 text-small">
                {step > i ? (
                  <CheckCircle2 className="w-5 h-5 text-green-600" />
                ) : step === i ? (
                  <Loader2 className="w-5 h-5 text-primary animate-spin" />
                ) : (
                  <Circle className="w-5 h-5 text-muted-foreground/40" />
                )}
                <span className={cn(step < i && "text-muted-foreground")}>{label}</span>
              </li>
            ))}
          </ul>
          <p className="text-label text-muted-foreground">
            Обычно это занимает 1–2 минуты. Не закрывайте страницу — когда урок будет готов, откроется редактор.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {failed && (
            <div className="flex gap-3 p-4 border border-red-200 bg-red-50 rounded-card text-small">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
              <div className="space-y-2">
                <p className="text-red-800">Урок создан, но ИИ не закончил: {failed.error}</p>
                <Link href={`/teacher/lessons/${failed.lessonId}`} className="text-primary underline">
                  Открыть урок в редакторе
                </Link>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="titleRu">Название (русский) *</Label>
            <Input
              id="titleRu"
              value={form.titleRu}
              onChange={(e) => set("titleRu", e.target.value)}
              placeholder={mode === "ai" ? "Знакомство: как представиться" : "Алфавит иврита — урок 1"}
              required
            />
          </div>

          {mode === "ai" ? (
            <div className="space-y-2">
              <Label htmlFor="topic">О чём урок</Label>
              <textarea
                id="topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Например: приветствия, как сказать своё имя и откуда ты, местоимения אני / אתה / את"
                rows={3}
                className={cn(inputClass, "resize-none")}
              />
              <p className="text-label text-muted-foreground">Можно оставить пустым — тогда ИИ возьмёт тему из названия</p>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="titleHe">Название (иврит)</Label>
                <Input
                  id="titleHe"
                  value={form.titleHe}
                  onChange={(e) => set("titleHe", e.target.value)}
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
                  onChange={(e) => set("descriptionRu", e.target.value)}
                  placeholder="Краткое описание урока..."
                  rows={3}
                  className={cn(inputClass, "resize-none")}
                />
              </div>
            </>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="level">Уровень</Label>
              <select
                id="level"
                value={form.level}
                onChange={(e) => set("level", e.target.value as Level)}
                className={cn(inputClass, "h-10 rounded-full")}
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
                onChange={(e) => set("durationMinutes", parseInt(e.target.value) || 60)}
              />
            </div>
          </div>

          {mode === "ai" && (
            <>
              <div className="space-y-2">
                <Label>Кто пишет текст урока</Label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-muted rounded-card">
                  {([
                    { value: "claude", label: "Claude" },
                    { value: "chatgpt", label: "ChatGPT" },
                  ] as const).map(({ value, label }) => (
                    <button
                      key={value}
                      type="button"
                      disabled={loading || (value === "chatgpt" && !chatgptReady)}
                      onClick={() => setWriter(value)}
                      className={cn(
                        "py-2 rounded-chip text-small font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed",
                        writer === value ? "lx-btn-sand" : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p className="text-label text-muted-foreground">
                  {chatgptReady
                    ? "Упражнения и карточки в любом случае делает Claude — по тексту урока"
                    : "ChatGPT пока не подключён: нужен ключ OpenAI в настройках сайта"}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="exCount">Упражнений</Label>
                  <Input
                    id="exCount"
                    type="number"
                    min={4}
                    max={20}
                    value={exCount}
                    onChange={(e) => setExCount(Math.min(20, Math.max(4, parseInt(e.target.value) || 10)))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="fcCount">Карточек</Label>
                  <Input
                    id="fcCount"
                    type="number"
                    min={4}
                    max={30}
                    value={fcCount}
                    onChange={(e) => setFcCount(Math.min(30, Math.max(4, parseInt(e.target.value) || 12)))}
                  />
                </div>
              </div>
              <p className="text-label text-muted-foreground -mt-2">
                Упражнения будут разных видов: соответствие, пропуски, перевод, огласовки, диалог, найди ошибку и другие
              </p>

              {materials.length > 0 && (
                <details className="border rounded-chip p-3">
                  <summary className="text-small cursor-pointer select-none">
                    Опереться на мои материалы{materialIds.length ? ` (выбрано: ${materialIds.length})` : ""}
                  </summary>
                  <div className="mt-3 space-y-1.5 max-h-56 overflow-y-auto">
                    {materials.map((m) => (
                      <label key={m.id} className="flex items-center gap-2 text-small">
                        <input
                          type="checkbox"
                          checked={materialIds.includes(m.id)}
                          onChange={(e) =>
                            setMaterialIds((ids) => (e.target.checked ? [...ids, m.id] : ids.filter((x) => x !== m.id)))
                          }
                        />
                        <span className="truncate">{m.title}</span>
                      </label>
                    ))}
                  </div>
                </details>
              )}
            </>
          )}

          {mode === "manual" && (
            <div className="space-y-2">
              <Label htmlFor="tags">Теги (через запятую)</Label>
              <Input
                id="tags"
                value={form.tags}
                onChange={(e) => set("tags", e.target.value)}
                placeholder="алфавит, произношение, буквы"
              />
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            <Button type="submit" disabled={loading}>
              {loading ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : mode === "ai" ? (
                <Sparkles className="w-4 h-4 mr-2" />
              ) : null}
              {mode === "ai" ? "Создать урок с ИИ" : "Создать и перейти к редактору"}
            </Button>
            <Link href="/teacher/lessons">
              <Button type="button" variant="outline">
                Отмена
              </Button>
            </Link>
          </div>
        </form>
      )}
    </div>
  )
}
