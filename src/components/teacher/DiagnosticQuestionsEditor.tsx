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
import { DIAG_PASS, DIAG_SECTIONS, sectionOf, type DiagSection } from "@/lib/diagnostic-format"
import { fieldClass } from "@/components/ui/input"

type Kind = "choice" | "fill" | "writing"

/** A task as ChatGPT drafts it and as the server actions take it */
type TaskInput = {
  kind: Kind; section: DiagSection; textRu: string; textHe: string; passage: string
  options: string[]; correctAnswer: string; accepted: string[]; explanation: string
}

export interface DiagnosticQuestionRow {
  id: string
  level: string
  type: string
  section: string | null
  passage: string | null
  textRu: string
  textHe: string | null
  options: string[]
  correctAnswer: string
  explanation: string | null
  isActive: boolean
}

type Draft = TaskInput & { correct: number; acceptedText: string }

const KINDS: Array<{ key: Kind; label: string }> = [
  { key: "choice", label: "Выбор ответа" },
  { key: "fill", label: "Вписать слово" },
  { key: "writing", label: "Письмо" },
]

function kindOf(type: string): Kind {
  return type === "WRITTEN" ? "writing" : type === "FILL_BLANK" ? "fill" : "choice"
}

function toTask(q: DiagnosticQuestionRow): TaskInput {
  const kind = kindOf(q.type)
  return {
    kind, section: kind === "writing" ? "WRITING" : sectionOf(q.section), textRu: q.textRu, textHe: q.textHe ?? "",
    passage: q.passage ?? "", options: kind === "choice" ? q.options : [], correctAnswer: q.correctAnswer,
    accepted: kind === "fill" ? q.options : [], explanation: q.explanation ?? "",
  }
}

const emptyDraft = (section: DiagSection = "LANGUAGE", passage = ""): Draft => ({
  kind: section === "WRITING" ? "writing" : "choice", section, textRu: "", textHe: "", passage,
  options: ["", "", "", ""], correct: 0, correctAnswer: "", accepted: [], acceptedText: "", explanation: "",
})

function toDraft(t: TaskInput): Draft {
  const options = t.kind === "choice" ? (t.options.length >= 2 ? [...t.options] : [...t.options, "", ""].slice(0, 2)) : ["", "", "", ""]
  return { ...t, options, correct: Math.max(0, options.indexOf(t.correctAnswer)), acceptedText: t.accepted.join("\n") }
}

function fromDraft(d: Draft): TaskInput {
  const section: DiagSection = d.kind === "writing" ? "WRITING" : d.section === "WRITING" ? "LANGUAGE" : d.section
  return {
    kind: d.kind, section, textRu: d.textRu, textHe: d.textHe, passage: section === "READING" ? d.passage : "",
    explanation: d.kind === "writing" ? "" : d.explanation,
    options: d.kind === "choice" ? d.options : [],
    correctAnswer: d.kind === "choice" ? d.options[d.correct]?.trim() ?? "" : d.correctAnswer,
    accepted: d.kind === "fill" ? d.acceptedText.split(/\n|,/).map((s) => s.trim()).filter(Boolean) : [],
  }
}

/** How a task looks in the list and in ChatGPT's draft */
function TaskView({ t, n, showPassage }: { t: TaskInput; n: number; showPassage: boolean }) {
  return (
    <div className="min-w-0 flex-1 space-y-2">
      <p className="flex flex-wrap items-center gap-2 text-small font-medium" dir="auto">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-label font-medium">{n}</span>
        <span className="rounded-full bg-muted px-2 py-0.5 text-label font-normal text-muted-foreground">{KINDS.find((k) => k.key === t.kind)?.label}</span>
        {t.textRu}
      </p>
      {showPassage && t.passage && (
        <details className="rounded-chip bg-muted/50 px-3 py-2">
          <summary className="cursor-pointer text-label text-muted-foreground">Текст для чтения</summary>
          <p className="hebrew-text mt-2 whitespace-pre-line text-base leading-relaxed" dir="rtl">{t.passage}</p>
        </details>
      )}
      {t.textHe && <p className="hebrew-text text-base" dir="rtl">{t.textHe}</p>}
      {t.kind === "choice" ? (
        <ul className="flex flex-wrap gap-1.5">
          {t.options.map((o) => (
            <li key={o} dir="auto" className={`rounded-full px-2.5 py-0.5 text-label ${o === t.correctAnswer ? "bg-emerald-100 font-medium text-emerald-800" : "bg-muted text-muted-foreground"}`}>
              {o === t.correctAnswer && <Check className="mr-1 inline h-3 w-3" />}{o}
            </li>
          ))}
        </ul>
      ) : t.kind === "fill" ? (
        <p className="text-label">
          <span className="text-muted-foreground">Ответ: </span>
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-medium text-emerald-800" dir="auto">{t.correctAnswer}</span>
          {t.accepted.length > 0 && <span className="text-muted-foreground" dir="auto"> · тоже верно: {t.accepted.join(", ")}</span>}
        </p>
      ) : (
        <p className="text-label text-muted-foreground" dir="auto"><span className="font-medium">На что смотрит ChatGPT при проверке:</span> {t.correctAnswer}</p>
      )}
      {t.explanation && <p className="text-label text-muted-foreground" dir="auto">{t.explanation}</p>}
    </div>
  )
}

/** Tasks of one level in the three parts of the exam; a reading text is shown once, above its first question */
function Sections<T>({ items, task, render }: { items: T[]; task: (x: T) => TaskInput; render: (x: T, n: number, showPassage: boolean) => React.ReactNode }) {
  let n = 0
  return (
    <div className="space-y-5">
      {DIAG_SECTIONS.map((s) => {
        const list = items.filter((x) => task(x).section === s.key)
        if (!list.length) return null
        return (
          <section key={s.key} className="space-y-2">
            <h3 className="text-label font-semibold uppercase tracking-widest text-muted-foreground">{s.label} · {s.weight} баллов</h3>
            {list.map((x, i) => {
              const t = task(x)
              const showPassage = s.key === "READING" && (i === 0 || task(list[i - 1]).passage !== t.passage)
              return render(x, ++n, showPassage)
            })}
          </section>
        )
      })}
    </div>
  )
}

/** The level test, level by level: the teacher reads, corrects, adds and switches tasks off */
export function DiagnosticQuestionsEditor({ levels, questions, readOnly }: {
  levels: Array<{ value: string; label: string }>
  questions: DiagnosticQuestionRow[]
  readOnly: boolean
}) {
  const router = useRouter()
  const [level, setLevel] = useState(levels[0]?.value ?? "ZERO")
  const [editing, setEditing] = useState<string | null>(null) // question id, or "new"
  const [draft, setDraft] = useState<Draft>(() => emptyDraft())
  const [pending, startTransition] = useTransition()
  // ChatGPT: a new test for the level (shown before saving), and a wish for reworking one task
  const [aiOpen, setAiOpen] = useState(false)
  const [aiWish, setAiWish] = useState("")
  const [aiBusy, setAiBusy] = useState(false)
  const [drafted, setDrafted] = useState<TaskInput[] | null>(null)
  const [redoWish, setRedoWish] = useState("")
  const [redoBusy, setRedoBusy] = useState(false)

  const inLevel = questions.filter((q) => q.level === level)
  const active = inLevel.filter((q) => q.isActive)
  const off = inLevel.filter((q) => !q.isActive)

  function startEdit(q: DiagnosticQuestionRow | null) {
    setEditing(q ? q.id : "new")
    const lastPassage = [...active].reverse().find((x) => sectionOf(x.section) === "READING")?.passage ?? ""
    setDraft(q ? toDraft(toTask(q)) : emptyDraft("LANGUAGE", lastPassage))
    setRedoWish("")
  }

  async function writeLevel() {
    setAiBusy(true)
    const res = await draftLevelWithChatGPT(level, aiWish)
    setAiBusy(false)
    if (res.success) setDrafted(res.questions)
    else toast.error(res.error)
  }

  function saveDrafted(mode: "replace" | "add") {
    if (!drafted) return
    if (mode === "replace" && !window.confirm(`Заменить задания уровня новыми (${drafted.length})? Старые не удалятся: они будут в списке «Выключенные», их можно вернуть.`)) return
    startTransition(async () => {
      const res = await saveDraftedQuestions(level, drafted, mode)
      if (res.success) {
        toast.success(mode === "replace" ? "Задания уровня заменены" : "Задания добавлены")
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
      setDraft(toDraft(res.question))
      toast.success("ChatGPT переделал задание — проверьте и сохраните")
    } else toast.error(res.error)
  }

  function save() {
    startTransition(async () => {
      const res = editing === "new"
        ? await addDiagnosticQuestion(level, fromDraft(draft))
        : await saveDiagnosticQuestion(editing!, fromDraft(draft))
      if (res.success) {
        toast.success(editing === "new" ? "Задание добавлено" : "Задание сохранено")
        setEditing(null)
        router.refresh()
      } else toast.error(res.error)
    })
  }

  function toggle(q: DiagnosticQuestionRow) {
    startTransition(async () => {
      const res = await setDiagnosticQuestionActive(q.id, !q.isActive)
      if (res.success) { toast.success(q.isActive ? "Задание выключено" : "Задание снова в тесте"); router.refresh() }
      else toast.error(res.error)
    })
  }

  const field = `${fieldClass} py-2.5`
  const chip = (on: boolean) => `ds-press rounded-full border px-3 py-1 text-label ${on ? "lx-btn-sand border-transparent" : "lx-btn-ghost"}`

  const form = (
    <div className="space-y-3 rounded-card border border-primary/40 bg-card p-4">
      <div className="flex flex-wrap gap-1.5">
        {KINDS.map((k) => (
          <button key={k.key} type="button" className={chip(draft.kind === k.key)}
            onClick={() => setDraft({ ...draft, kind: k.key, section: k.key === "writing" ? "WRITING" : draft.section === "WRITING" ? "LANGUAGE" : draft.section })}>
            {k.label}
          </button>
        ))}
        {draft.kind !== "writing" && (
          <span className="ms-auto flex gap-1.5">
            {(["LANGUAGE", "READING"] as const).map((s) => (
              <button key={s} type="button" className={chip(draft.section === s)} onClick={() => setDraft({ ...draft, section: s })}>
                {DIAG_SECTIONS.find((x) => x.key === s)?.label}
              </button>
            ))}
          </span>
        )}
      </div>
      {draft.section === "READING" && draft.kind !== "writing" && (
        <label className="block space-y-1">
          <span className="text-label text-muted-foreground">Текст для чтения — у всех вопросов к одному тексту он должен совпадать</span>
          <textarea className={`${field} hebrew-text`} dir="rtl" rows={6} value={draft.passage} onChange={(e) => setDraft({ ...draft, passage: e.target.value })} />
        </label>
      )}
      <label className="block space-y-1">
        <span className="text-label text-muted-foreground">Задание (по-русски)</span>
        <textarea className={field} rows={2} dir="auto" value={draft.textRu} onChange={(e) => setDraft({ ...draft, textRu: e.target.value })} />
      </label>
      <label className="block space-y-1">
        <span className="text-label text-muted-foreground">
          {draft.kind === "fill" ? "Предложение на иврите, место пропуска — ___" : draft.kind === "writing" ? "Тема на иврите" : draft.section === "READING" ? "Вопрос к тексту на иврите" : "Текст на иврите под заданием (если нужен)"}
        </span>
        <input className={`${field} hebrew-text`} dir="rtl" value={draft.textHe} onChange={(e) => setDraft({ ...draft, textHe: e.target.value })} />
      </label>

      {draft.kind === "choice" && (
        <div className="space-y-1.5">
          <span className="text-label text-muted-foreground">Варианты ответа — кружком отметьте правильный</span>
          {draft.options.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <input type="radio" name="correct" checked={draft.correct === i} onChange={() => setDraft({ ...draft, correct: i })}
                aria-label={`Вариант ${i + 1} правильный`} className="h-4 w-4 shrink-0 accent-primary" />
              <input className={field} dir="auto" value={o} placeholder={`Вариант ${i + 1}`}
                onChange={(e) => setDraft({ ...draft, options: draft.options.map((x, j) => (j === i ? e.target.value : x)) })} />
              {draft.options.length > 2 && (
                <button type="button" aria-label="Убрать вариант" className="p-1 text-muted-foreground hover:text-foreground"
                  onClick={() => setDraft({ ...draft, options: draft.options.filter((_, j) => j !== i), correct: draft.correct === i ? 0 : draft.correct > i ? draft.correct - 1 : draft.correct })}>
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
          {draft.options.length < 6 && (
            <button type="button" className="text-label text-primary hover:underline" onClick={() => setDraft({ ...draft, options: [...draft.options, ""] })}>
              + ещё вариант
            </button>
          )}
        </div>
      )}
      {draft.kind === "fill" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-label text-muted-foreground">Правильный ответ</span>
            <input className={`${field} hebrew-text`} dir="rtl" value={draft.correctAnswer} onChange={(e) => setDraft({ ...draft, correctAnswer: e.target.value })} />
          </label>
          <label className="block space-y-1">
            <span className="text-label text-muted-foreground">Тоже верно (другие написания, каждое с новой строки)</span>
            <textarea className={`${field} hebrew-text`} dir="rtl" rows={2} value={draft.acceptedText} onChange={(e) => setDraft({ ...draft, acceptedText: e.target.value })} />
          </label>
          <p className="text-label text-muted-foreground sm:col-span-2">Огласовки и знаки препинания при проверке не учитываются.</p>
        </div>
      )}
      {draft.kind === "writing" && (
        <label className="block space-y-1">
          <span className="text-label text-muted-foreground">На что смотреть при проверке (ChatGPT ставит оценку от 0 до 100, вы видите текст и оценку)</span>
          <textarea className={field} rows={2} value={draft.correctAnswer} onChange={(e) => setDraft({ ...draft, correctAnswer: e.target.value })}
            placeholder="Например: 3–4 предложения о вчерашнем дне, глаголы в прошедшем времени, связки כי, אבל, אחר כך" />
        </label>
      )}
      {draft.kind !== "writing" && (
        <label className="block space-y-1">
          <span className="text-label text-muted-foreground">Пояснение после ответа (если нужно)</span>
          <textarea className={field} rows={2} dir="auto" value={draft.explanation} onChange={(e) => setDraft({ ...draft, explanation: e.target.value })} />
        </label>
      )}
      <div className="space-y-2 rounded-chip bg-muted/50 p-3">
        <span className="text-label text-muted-foreground">Переделать с ChatGPT: напишите, что изменить (или оставьте пустым)</span>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input className={field} value={redoWish} placeholder="Например: сделай сложнее, проверь будущее время, другой вопрос к тексту"
            onChange={(e) => setRedoWish(e.target.value)} />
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

  const card = (q: DiagnosticQuestionRow, n: number, showPassage: boolean) => editing === q.id ? <div key={q.id}>{form}</div> : (
    <div key={q.id} className={`rounded-card border bg-card p-4 ${q.isActive ? "" : "opacity-60"}`}>
      <div className="flex items-start gap-3">
        <TaskView t={toTask(q)} n={n} showPassage={showPassage} />
        {!readOnly && (
          <div className="flex shrink-0 gap-1">
            <button type="button" title="Изменить" aria-label="Изменить" className="rounded-chip p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" onClick={() => startEdit(q)} disabled={pending}>
              <Pencil className="h-4 w-4" />
            </button>
            <button type="button" title={q.isActive ? "Выключить из теста" : "Вернуть в тест"} aria-label={q.isActive ? "Выключить из теста" : "Вернуть в тест"} className="rounded-chip p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" onClick={() => toggle(q)} disabled={pending}>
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
            <button key={l.value} type="button" role="tab" aria-selected={level === l.value}
              onClick={() => { setLevel(l.value); setEditing(null); setDrafted(null); setAiOpen(false) }}
              className={`ds-press rounded-full border px-3 py-1.5 text-small ${level === l.value ? "lx-btn-sand border-transparent" : "lx-btn-ghost"}`}>
              {l.label} <span className="opacity-70">· {n}</span>
            </button>
          )
        })}
      </div>

      <p className="text-small text-muted-foreground">
        Тест уровня устроен как экзамен окончания ульпана: язык — 40 баллов, понимание текста — 30, письмо — 30.
        Ученик переходит на следующий уровень, если набрал от {DIAG_PASS} баллов из 100. Сейчас на этом уровне заданий: {active.length}.
      </p>

      {!readOnly && (
        <div className="rounded-card border border-violet-200 bg-violet-50/50 p-4 space-y-3 dark:border-violet-900 dark:bg-violet-950/20">
          {!aiOpen ? (
            <Button size="sm" variant="outline" onClick={() => setAiOpen(true)}>
              <Sparkles className="mr-1.5 h-4 w-4" /> Написать тест уровня с ChatGPT
            </Button>
          ) : drafted ? (
            <>
              <p className="text-small font-medium">ChatGPT написал {drafted.length} заданий для уровня. Они ещё не сохранены — посмотрите их:</p>
              <Sections items={drafted.map((t, i) => ({ t, i }))} task={(x) => x.t} render={(x, n, showPassage) => (
                <div key={x.i} className="rounded-card border bg-card p-3">
                  <div className="flex items-start gap-3">
                    <TaskView t={x.t} n={n} showPassage={showPassage} />
                    <button type="button" title="Убрать это задание" aria-label="Убрать это задание" className="rounded-chip p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                      onClick={() => setDrafted(drafted.filter((_, j) => j !== x.i))}>
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )} />
              <p className="text-label text-muted-foreground">Отдельное задание потом можно поправить карандашом или переделать с ChatGPT.</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => saveDrafted("replace")} disabled={pending || drafted.length === 0}>Заменить ими задания уровня</Button>
                <Button size="sm" variant="outline" onClick={() => saveDrafted("add")} disabled={pending || drafted.length === 0}>Добавить к уровню</Button>
                <Button size="sm" variant="outline" onClick={writeLevel} disabled={pending || aiBusy}>
                  {aiBusy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1.5 h-4 w-4" />} Написать заново
                </Button>
                <Button size="sm" variant="ghost" onClick={() => { setDrafted(null); setAiOpen(false) }} disabled={pending}>Отмена</Button>
              </div>
            </>
          ) : (
            <>
              <p className="text-small font-medium">
                ChatGPT напишет весь тест уровня по образцу экзамена ульпана: задания на язык, текст с вопросами и задание на письмо.
                Сначала вы их посмотрите, сохраняются они только по вашей кнопке.
              </p>
              <textarea className={field} rows={2} value={aiWish} onChange={(e) => setAiWish(e.target.value)}
                placeholder="Пожелание (необязательно): например, текст про работу, больше заданий на будущее время" />
              <div className="flex flex-wrap items-center gap-2">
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

      <Sections items={active} task={toTask} render={card} />

      {!readOnly && (editing === "new" ? form : (
        <Button variant="outline" size="sm" onClick={() => startEdit(null)}>
          <Plus className="mr-1.5 h-4 w-4" /> Добавить задание
        </Button>
      ))}

      {off.length > 0 && (
        <section className="space-y-2 pt-2">
          <h2 className="text-label font-semibold uppercase tracking-widest text-muted-foreground">Выключенные — в тест не попадают</h2>
          {off.map((q, i) => card(q, i + 1, sectionOf(q.section) === "READING"))}
        </section>
      )}
    </div>
  )
}
