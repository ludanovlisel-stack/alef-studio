"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Check, Eye, EyeOff, Loader2, Pencil, Plus, Sparkles, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  addDiagnosticQuestion, draftLevelWithChatGPT, redoQuestionWithChatGPT, saveDiagnosticQuestion, saveDraftedQuestions,
  setDiagnosticQuestionActive,
} from "@/server/actions/diagnostic-teacher"

type Drafted = { textRu: string; textHe: string; options: string[]; correctAnswer: string; explanation: string }

export interface DiagnosticQuestionRow {
  id: string
  level: string
  textRu: string
  textHe: string | null
  options: string[]
  correctAnswer: string
  explanation: string | null
  isActive: boolean
}

type Draft = { textRu: string; textHe: string; options: string[]; correct: number; explanation: string }

const emptyDraft = (): Draft => ({ textRu: "", textHe: "", options: ["", "", "", ""], correct: 0, explanation: "" })

function toDraft(q: DiagnosticQuestionRow): Draft {
  const options = q.options.length >= 2 ? [...q.options] : [...q.options, "", ""].slice(0, Math.max(2, q.options.length))
  return { textRu: q.textRu, textHe: q.textHe ?? "", options, correct: Math.max(0, options.indexOf(q.correctAnswer)), explanation: q.explanation ?? "" }
}

function fromDraft(d: Draft) {
  return {
    textRu: d.textRu, textHe: d.textHe, explanation: d.explanation,
    options: d.options, correctAnswer: d.options[d.correct]?.trim() ?? "",
  }
}

/** The questions of the level test, level by level: the teacher reads, corrects, adds and switches them off */
export function DiagnosticQuestionsEditor({ levels, questions, readOnly }: {
  levels: Array<{ value: string; label: string }>
  questions: DiagnosticQuestionRow[]
  readOnly: boolean
}) {
  const router = useRouter()
  const [level, setLevel] = useState(levels[0]?.value ?? "ZERO")
  const [editing, setEditing] = useState<string | null>(null) // question id, or "new"
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [pending, startTransition] = useTransition()
  // ChatGPT: a new set for the level (shown before saving), and a wish for reworking one question
  const [aiOpen, setAiOpen] = useState(false)
  const [aiWish, setAiWish] = useState("")
  const [aiCount, setAiCount] = useState(10)
  const [aiBusy, setAiBusy] = useState(false)
  const [drafted, setDrafted] = useState<Drafted[] | null>(null)
  const [redoWish, setRedoWish] = useState("")
  const [redoBusy, setRedoBusy] = useState(false)

  const inLevel = questions.filter((q) => q.level === level)
  const active = inLevel.filter((q) => q.isActive)
  const off = inLevel.filter((q) => !q.isActive)

  function startEdit(q: DiagnosticQuestionRow | null) {
    setEditing(q ? q.id : "new")
    setDraft(q ? toDraft(q) : emptyDraft())
    setRedoWish("")
  }

  async function writeLevel() {
    setAiBusy(true)
    const res = await draftLevelWithChatGPT(level, aiWish, aiCount)
    setAiBusy(false)
    if (res.success) setDrafted(res.questions)
    else toast.error(res.error)
  }

  function saveDrafted(mode: "replace" | "add") {
    if (!drafted) return
    if (mode === "replace" && !window.confirm(`Заменить вопросы уровня новыми (${drafted.length})? Старые не удалятся: они будут в списке «Выключенные», их можно вернуть.`)) return
    startTransition(async () => {
      const res = await saveDraftedQuestions(level, drafted, mode)
      if (res.success) {
        toast.success(mode === "replace" ? "Вопросы уровня заменены" : "Вопросы добавлены")
        setDrafted(null); setAiOpen(false); setAiWish("")
        router.refresh()
      } else toast.error(res.error)
    })
  }

  async function redo() {
    setRedoBusy(true)
    const res = await redoQuestionWithChatGPT(level, fromDraft(draft), redoWish, editing === "new" ? null : editing)
    setRedoBusy(false)
    if (res.success) {
      const q = res.question
      setDraft({ textRu: q.textRu, textHe: q.textHe, options: q.options, correct: Math.max(0, q.options.indexOf(q.correctAnswer)), explanation: q.explanation })
      toast.success("ChatGPT переделал вопрос — проверьте и сохраните")
    } else toast.error(res.error)
  }

  function save() {
    startTransition(async () => {
      const res = editing === "new"
        ? await addDiagnosticQuestion(level, fromDraft(draft))
        : await saveDiagnosticQuestion(editing!, fromDraft(draft))
      if (res.success) {
        toast.success(editing === "new" ? "Вопрос добавлен" : "Вопрос сохранён")
        setEditing(null)
        router.refresh()
      } else toast.error(res.error)
    })
  }

  function toggle(q: DiagnosticQuestionRow) {
    startTransition(async () => {
      const res = await setDiagnosticQuestionActive(q.id, !q.isActive)
      if (res.success) { toast.success(q.isActive ? "Вопрос выключен" : "Вопрос снова в тесте"); router.refresh() }
      else toast.error(res.error)
    })
  }

  const field = "w-full border rounded-lg px-3 py-2 text-sm bg-background"

  const form = (
    <div className="space-y-3 rounded-xl border border-primary/40 bg-card p-4">
      <label className="block space-y-1">
        <span className="text-xs text-muted-foreground">Вопрос</span>
        <textarea className={field} rows={2} dir="auto" value={draft.textRu} onChange={(e) => setDraft({ ...draft, textRu: e.target.value })} />
      </label>
      <label className="block space-y-1">
        <span className="text-xs text-muted-foreground">Текст на иврите под вопросом (если нужен)</span>
        <input className={`${field} hebrew-text`} dir="rtl" value={draft.textHe} onChange={(e) => setDraft({ ...draft, textHe: e.target.value })} />
      </label>
      <div className="space-y-1.5">
        <span className="text-xs text-muted-foreground">Варианты ответа — кружком отметьте правильный</span>
        {draft.options.map((o, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              type="radio"
              name="correct"
              checked={draft.correct === i}
              onChange={() => setDraft({ ...draft, correct: i })}
              aria-label={`Вариант ${i + 1} правильный`}
              className="h-4 w-4 shrink-0 accent-primary"
            />
            <input
              className={field}
              dir="auto"
              value={o}
              placeholder={`Вариант ${i + 1}`}
              onChange={(e) => setDraft({ ...draft, options: draft.options.map((x, j) => (j === i ? e.target.value : x)) })}
            />
            {draft.options.length > 2 && (
              <button
                type="button"
                aria-label="Убрать вариант"
                className="p-1 text-muted-foreground hover:text-foreground"
                onClick={() => setDraft({
                  ...draft,
                  options: draft.options.filter((_, j) => j !== i),
                  correct: draft.correct === i ? 0 : draft.correct > i ? draft.correct - 1 : draft.correct,
                })}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
        {draft.options.length < 6 && (
          <button type="button" className="text-xs text-primary hover:underline" onClick={() => setDraft({ ...draft, options: [...draft.options, ""] })}>
            + ещё вариант
          </button>
        )}
      </div>
      <label className="block space-y-1">
        <span className="text-xs text-muted-foreground">Пояснение после ответа (если нужно)</span>
        <textarea className={field} rows={2} dir="auto" value={draft.explanation} onChange={(e) => setDraft({ ...draft, explanation: e.target.value })} />
      </label>
      <div className="space-y-2 rounded-lg bg-muted/50 p-3">
        <span className="text-xs text-muted-foreground">Переделать с ChatGPT: напишите, что изменить (или оставьте пустым)</span>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            className={field}
            value={redoWish}
            placeholder="Например: сделай сложнее, проверь прошедшее время, дай вопрос на чтение"
            onChange={(e) => setRedoWish(e.target.value)}
          />
          <Button size="sm" variant="outline" onClick={redo} disabled={redoBusy || pending} className="shrink-0">
            {redoBusy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1.5 h-4 w-4" />}
            {editing === "new" && !draft.textRu.trim() ? "Написать с ChatGPT" : "Переделать"}
          </Button>
        </div>
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={save} disabled={pending || redoBusy}>
          {pending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Check className="mr-1.5 h-4 w-4" />}
          Сохранить
        </Button>
        <Button size="sm" variant="outline" onClick={() => setEditing(null)} disabled={pending}>Отмена</Button>
      </div>
    </div>
  )

  const card = (q: DiagnosticQuestionRow, n: number) => editing === q.id ? <div key={q.id}>{form}</div> : (
    <div key={q.id} className={`rounded-xl border bg-card p-4 ${q.isActive ? "" : "opacity-60"}`}>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">{n}</span>
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-sm font-medium" dir="auto">{q.textRu}</p>
          {q.textHe && <p className="hebrew-text text-base" dir="rtl">{q.textHe}</p>}
          <ul className="flex flex-wrap gap-1.5">
            {q.options.map((o) => (
              <li
                key={o}
                dir="auto"
                className={`rounded-full px-2.5 py-0.5 text-xs ${o === q.correctAnswer ? "bg-emerald-100 font-medium text-emerald-800" : "bg-muted text-muted-foreground"}`}
              >
                {o === q.correctAnswer && <Check className="mr-1 inline h-3 w-3" />}{o}
              </li>
            ))}
          </ul>
          {q.explanation && <p className="text-xs text-muted-foreground" dir="auto">{q.explanation}</p>}
        </div>
        {!readOnly && (
          <div className="flex shrink-0 gap-1">
            <button type="button" title="Изменить" aria-label="Изменить" className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" onClick={() => startEdit(q)} disabled={pending}>
              <Pencil className="h-4 w-4" />
            </button>
            <button type="button" title={q.isActive ? "Выключить из теста" : "Вернуть в тест"} aria-label={q.isActive ? "Выключить из теста" : "Вернуть в тест"} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" onClick={() => toggle(q)} disabled={pending}>
              {q.isActive ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        )}
      </div>
    </div>
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Уровни">
        {levels.map((l) => {
          const n = questions.filter((q) => q.level === l.value && q.isActive).length
          return (
            <button
              key={l.value}
              type="button"
              role="tab"
              aria-selected={level === l.value}
              onClick={() => { setLevel(l.value); setEditing(null); setDrafted(null); setAiOpen(false) }}
              className={`rounded-full border px-3 py-1.5 text-sm ${level === l.value ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted"}`}
            >
              {l.label} <span className="opacity-70">· {n}</span>
            </button>
          )
        })}
      </div>

      <p className="text-sm text-muted-foreground">
        На этом уровне в тесте {active.length} {active.length === 1 ? "вопрос" : active.length < 5 ? "вопроса" : "вопросов"}.
        Ученик переходит на следующий уровень, если ответил правильно хотя бы на половину.
      </p>

      {!readOnly && (
        <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-4 space-y-3 dark:border-violet-900 dark:bg-violet-950/20">
          {!aiOpen ? (
            <Button size="sm" variant="outline" onClick={() => setAiOpen(true)}>
              <Sparkles className="mr-1.5 h-4 w-4" /> Написать вопросы уровня с ChatGPT
            </Button>
          ) : drafted ? (
            <>
              <p className="text-sm font-medium">ChatGPT написал {drafted.length} вопросов для уровня. Они ещё не сохранены — посмотрите их:</p>
              <div className="space-y-2">
                {drafted.map((q, i) => (
                  <div key={i} className="rounded-xl border bg-card p-3">
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">{i + 1}</span>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <p className="text-sm font-medium" dir="auto">{q.textRu}</p>
                        {q.textHe && <p className="hebrew-text text-base" dir="rtl">{q.textHe}</p>}
                        <ul className="flex flex-wrap gap-1.5">
                          {q.options.map((o) => (
                            <li key={o} dir="auto" className={`rounded-full px-2.5 py-0.5 text-xs ${o === q.correctAnswer ? "bg-emerald-100 font-medium text-emerald-800" : "bg-muted text-muted-foreground"}`}>
                              {o === q.correctAnswer && <Check className="mr-1 inline h-3 w-3" />}{o}
                            </li>
                          ))}
                        </ul>
                        {q.explanation && <p className="text-xs text-muted-foreground" dir="auto">{q.explanation}</p>}
                      </div>
                      <button type="button" title="Убрать этот вопрос" aria-label="Убрать этот вопрос" className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                        onClick={() => setDrafted(drafted.filter((_, j) => j !== i))}>
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">Отдельный вопрос потом можно поправить карандашом или переделать с ChatGPT.</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => saveDrafted("replace")} disabled={pending || drafted.length === 0}>Заменить ими вопросы уровня</Button>
                <Button size="sm" variant="outline" onClick={() => saveDrafted("add")} disabled={pending || drafted.length === 0}>Добавить к уровню</Button>
                <Button size="sm" variant="outline" onClick={writeLevel} disabled={pending || aiBusy}>
                  {aiBusy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1.5 h-4 w-4" />} Написать заново
                </Button>
                <Button size="sm" variant="ghost" onClick={() => { setDrafted(null); setAiOpen(false) }} disabled={pending}>Отмена</Button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm font-medium">ChatGPT напишет новые вопросы для уровня. Сначала вы их посмотрите, сохраняются они только по вашей кнопке.</p>
              <textarea
                className={field}
                rows={2}
                value={aiWish}
                placeholder="Пожелание (необязательно): например, больше вопросов на чтение и понимание, меньше на грамматику"
                onChange={(e) => setAiWish(e.target.value)}
              />
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 text-sm">
                  Сколько вопросов
                  <input type="number" min={1} max={15} className="w-16 rounded-lg border bg-background px-2 py-1 text-sm" value={aiCount}
                    onChange={(e) => setAiCount(Math.min(15, Math.max(1, Number(e.target.value) || 10)))} />
                </label>
                <Button size="sm" onClick={writeLevel} disabled={aiBusy}>
                  {aiBusy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1.5 h-4 w-4" />}
                  {aiBusy ? "ChatGPT пишет… (до пары минут)" : "Написать"}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setAiOpen(false)} disabled={aiBusy}>Отмена</Button>
              </div>
            </>
          )}
        </div>
      )}

      <div className="space-y-2">{active.map((q, i) => card(q, i + 1))}</div>

      {!readOnly && (editing === "new" ? form : (
        <Button variant="outline" size="sm" onClick={() => startEdit(null)}>
          <Plus className="mr-1.5 h-4 w-4" /> Добавить вопрос
        </Button>
      ))}

      {off.length > 0 && (
        <section className="space-y-2 pt-2">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Выключенные — в тест не попадают</h2>
          {off.map((q, i) => card(q, i + 1))}
        </section>
      )}
    </div>
  )
}
