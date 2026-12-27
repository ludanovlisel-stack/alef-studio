"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Check, Loader2, Pencil, Plus, Sparkles, Trash2, Undo2, Volume2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input, Textarea } from "@/components/ui/input"
import { KIDS_GROUPS, KIDS_PARTS, stepLabel, stepsOf, type KidsGroup, type KidsPart, type KidsTask, type KidsTaskRow } from "@/lib/kids-test"
import { approveKidsTasks, deleteKidsTask, saveKidsTask, voiceKidsTask, writeKidsStepWithChatGPT } from "@/server/actions/kids-test"

export interface KidsEditorRow extends KidsTaskRow { group: string; step: number; approved: boolean }

const empty: KidsTask = { part: "WORDS", kind: "choice", picture: "", textRu: "", textHe: "", say: "", passage: "", options: ["", "", ""], correctAnswer: "" }

const chip = (on: boolean) => `ds-press inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-small ${on ? "lx-btn-sand border-transparent font-semibold" : "lx-btn-ghost"}`

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block space-y-1"><span className="block text-label text-muted-foreground">{label}</span>{children}</label>
}

function TaskForm({ start, busy, onSave, onCancel }: { start: KidsTask; busy: boolean; onSave: (t: KidsTask) => void; onCancel: () => void }) {
  const [t, setT] = useState<KidsTask>(start)
  const set = (p: Partial<KidsTask>) => setT({ ...t, ...p })
  return (
    <form className="space-y-3 rounded-card border border-primary/40 bg-card p-4" onSubmit={(e) => { e.preventDefault(); onSave(t) }}>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Часть теста">
        {KIDS_PARTS.map((p) => (
          <button key={p.key} type="button" aria-pressed={t.part === p.key} className={chip(t.part === p.key)}
            onClick={() => set({ part: p.key as KidsPart, ...(p.key === "SPEAKING" ? { kind: "oral" as const } : {}) })}>{p.label}</button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Как отвечает ребёнок">
        {([["choice", "Выбирает вариант"], ["oral", "Отвечает вслух"]] as const).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={t.kind === k} className={chip(t.kind === k)}
            onClick={() => set({ kind: k, options: k === "choice" && t.options.length < 2 ? ["", "", ""] : t.options })}>{label}</button>
        ))}
      </div>
      <Field label="Задание по-русски"><Textarea rows={2} value={t.textRu} onChange={(e) => set({ textRu: e.target.value })} /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Иврит на экране (если нужен)"><Input className="hebrew-text" dir="rtl" value={t.textHe} onChange={(e) => set({ textHe: e.target.value })} /></Field>
        <Field label="Иврит на слух: на экране не виден"><Input className="hebrew-text" dir="rtl" value={t.say} onChange={(e) => set({ say: e.target.value })} /></Field>
      </div>
      <Field label="Картинка (один эмодзи, если нужна)"><Input className="max-w-32" value={t.picture} onChange={(e) => set({ picture: e.target.value })} /></Field>
      {t.part === "READING" && <Field label="Текст для чтения (если нужен)"><Textarea className="hebrew-text" dir="rtl" rows={4} value={t.passage} onChange={(e) => set({ passage: e.target.value })} /></Field>}
      {t.kind === "choice" ? (
        <fieldset className="space-y-2">
          <legend className="text-label text-muted-foreground">Варианты: кружком отметьте верный</legend>
          {t.options.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center">
                <input type="radio" name="kids-right" className="h-5 w-5 accent-[#dfbd91]" checked={!!o && o === t.correctAnswer} disabled={!o.trim()} onChange={() => set({ correctAnswer: o })} aria-label={`Вариант ${i + 1} верный`} />
              </span>
              <Input dir="auto" value={o} aria-label={`Вариант ${i + 1}`}
                onChange={(e) => set({ options: t.options.map((x, j) => (j === i ? e.target.value : x)), ...(o && o === t.correctAnswer ? { correctAnswer: e.target.value } : {}) })} />
            </div>
          ))}
          {t.options.length < 6 && <button type="button" className={chip(false)} onClick={() => set({ options: [...t.options, ""] })}><Plus className="h-4 w-4" aria-hidden="true" /> Ещё вариант</button>}
        </fieldset>
      ) : (
        <Field label="Пример хорошего ответа (на экране не виден)"><Input className="hebrew-text" dir="auto" value={t.correctAnswer} onChange={(e) => set({ correctAnswer: e.target.value })} /></Field>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>{busy && <Loader2 className="me-2 h-4 w-4 animate-spin" aria-hidden="true" />}Сохранить</Button>
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Отмена</Button>
      </div>
    </form>
  )
}

/** The children's test, step by step: ChatGPT's drafts are read, corrected and approved by the teacher */
export function KidsTestEditor({ rows, readOnly }: { rows: KidsEditorRow[]; readOnly: boolean }) {
  const router = useRouter()
  const [group, setGroup] = useState<KidsGroup>("age6")
  const [step, setStep] = useState(1)
  const [editing, setEditing] = useState<string | null>(null) // task id, or "new"
  const [aiOpen, setAiOpen] = useState(false)
  const [wish, setWish] = useState("")
  const [writing, setWriting] = useState(false)
  const [busy, start] = useTransition()

  const inStep = rows.filter((r) => r.group === group && r.step === step)
  const drafts = inStep.filter((r) => !r.approved)
  const toVoice = inStep.filter((r) => r.approved && r.say && !r.audioUrl)

  function run(action: () => Promise<{ success: boolean; error?: string }>, ok: string, after?: () => void) {
    start(async () => {
      const res = await action().catch(() => ({ success: false, error: "Проверьте интернет и попробуйте ещё раз" }))
      if (!res.success) { toast.error(res.error ?? "Не получилось"); return }
      toast.success(ok)
      after?.()
      router.refresh()
    })
  }

  async function write() {
    setWriting(true)
    const res = await writeKidsStepWithChatGPT(group, step, wish).catch(() => ({ success: false as const, error: "ChatGPT не ответил. Попробуйте ещё раз" }))
    setWriting(false)
    if (!res.success) { toast.error(res.error); return }
    toast.success(`Готово, черновиков: ${res.count}. Проверьте их и утвердите`)
    setAiOpen(false); setWish("")
    router.refresh()
  }

  async function voiceAll() {
    for (const r of toVoice) {
      const res = await voiceKidsTask(r.id)
      if (!res.success) return res
    }
    return { success: true }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Возраст">
        {KIDS_GROUPS.map((g) => <button key={g.key} type="button" aria-pressed={group === g.key} className={chip(group === g.key)} onClick={() => { setGroup(g.key); setStep(1); setEditing(null) }}>{g.label}</button>)}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Ступень">
        {stepsOf(group).map((s) => {
          const n = rows.filter((r) => r.group === group && r.step === s && r.approved).length
          return <button key={s} type="button" aria-pressed={step === s} className={chip(step === s)} onClick={() => { setStep(s); setEditing(null) }}>{stepLabel(group, s)} <span className="text-label opacity-80">{n}</span></button>
        })}
      </div>

      {!readOnly && (
        <div className="flex flex-wrap gap-2">
          {drafts.length > 0 && <Button disabled={busy} onClick={() => run(() => approveKidsTasks(drafts.map((d) => d.id), true), "Задания в тесте")}><Check className="me-2 h-4 w-4" aria-hidden="true" />Утвердить все черновики ({drafts.length})</Button>}
          <Button variant="outline" disabled={busy || writing} onClick={() => setAiOpen(!aiOpen)} aria-expanded={aiOpen}><Sparkles className="me-2 h-4 w-4" aria-hidden="true" />Написать с ChatGPT</Button>
          <Button variant="outline" disabled={busy} onClick={() => setEditing("new")}><Plus className="me-2 h-4 w-4" aria-hidden="true" />Своё задание</Button>
          {toVoice.length > 0 && <Button variant="outline" disabled={busy} onClick={() => run(voiceAll, "Озвучено")}><Volume2 className="me-2 h-4 w-4" aria-hidden="true" />Озвучить ({toVoice.length}), платно</Button>}
        </div>
      )}
      {aiOpen && !readOnly && (
        <div className="space-y-3 rounded-card border bg-card p-4">
          <Field label="Пожелание (можно оставить пустым)"><Textarea rows={2} value={wish} onChange={(e) => setWish(e.target.value)} /></Field>
          <p className="text-small text-muted-foreground">Один платный запрос: около 12 черновиков для «{stepLabel(group, step)}». Ребёнок увидит их только после вашего утверждения.</p>
          <Button onClick={write} disabled={writing}>{writing && <Loader2 className="me-2 h-4 w-4 animate-spin" aria-hidden="true" />}{writing ? "ChatGPT пишет…" : "Написать"}</Button>
        </div>
      )}
      {editing === "new" && <TaskForm key="new" start={empty} busy={busy} onCancel={() => setEditing(null)} onSave={(t) => run(() => saveKidsTask(null, group, step, t), "Черновик добавлен", () => setEditing(null))} />}

      {inStep.length === 0 && editing !== "new" && <p className="rounded-card border bg-card p-6 text-center text-small text-muted-foreground">На этой ступени пока нет заданий</p>}
      {KIDS_PARTS.map((p) => {
        const list = inStep.filter((r) => r.part === p.key)
        if (!list.length) return null
        return (
          <section key={p.key} className="space-y-2">
            <h2 className="text-lead font-semibold text-foreground">{p.label}</h2>
            {list.map((r) => editing === r.id ? (
              <TaskForm key={r.id} start={r} busy={busy} onCancel={() => setEditing(null)} onSave={(t) => run(() => saveKidsTask(r.id, group, step, { part: t.part, kind: t.kind, picture: t.picture, textRu: t.textRu, textHe: t.textHe, say: t.say, passage: t.passage, options: t.options, correctAnswer: t.correctAnswer }), "Сохранено", () => setEditing(null))} />
            ) : (
              <article key={r.id} className="space-y-3 rounded-card border bg-card p-4">
                <div className="flex items-start gap-3">
                  {r.picture && <span className="text-3xl leading-none" aria-hidden="true">{r.picture}</span>}
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="text-small font-medium text-foreground" dir="auto">{r.textRu}</p>
                    {r.passage && <p className="hebrew-text whitespace-pre-line rounded-chip bg-muted/50 px-3 py-2 text-base" dir="rtl">{r.passage}</p>}
                    {r.textHe && <p className="text-lead"><bdi className="hebrew-text">{r.textHe}</bdi></p>}
                    {r.say && <p className="flex flex-wrap items-center gap-2 text-small text-muted-foreground"><Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />На слух: <bdi className="hebrew-text text-lead text-foreground">{r.say}</bdi>{r.audioUrl ? "озвучено" : "без озвучки"}</p>}
                    {r.kind === "choice" ? (
                      <ul className="flex flex-wrap gap-2">
                        {r.options.map((o) => <li key={o} className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-small ${o === r.correctAnswer ? "border-lx-sand font-semibold text-foreground" : "text-muted-foreground"}`}>{o === r.correctAnswer && <Check className="h-3.5 w-3.5" aria-label="верный" />}<bdi>{o}</bdi></li>)}
                      </ul>
                    ) : <p className="text-small text-muted-foreground">Пример ответа: <bdi className="hebrew-text text-foreground">{r.correctAnswer}</bdi></p>}
                  </div>
                  <span className={`shrink-0 rounded-full border px-2.5 py-1 text-label ${r.approved ? "border-lx-sand text-foreground" : "text-muted-foreground"}`}>{r.approved ? "В тесте" : "Черновик"}</span>
                </div>
                {!readOnly && (
                  <div className="flex flex-wrap gap-2">
                    {r.approved
                      ? <button type="button" disabled={busy} className={chip(false)} onClick={() => run(() => approveKidsTasks([r.id], false), "Убрано из теста")}><Undo2 className="h-4 w-4" aria-hidden="true" /> Убрать из теста</button>
                      : <button type="button" disabled={busy} className={chip(false)} onClick={() => run(() => approveKidsTasks([r.id], true), "Задание в тесте")}><Check className="h-4 w-4" aria-hidden="true" /> Утвердить</button>}
                    <button type="button" disabled={busy} className={chip(false)} onClick={() => setEditing(r.id)}><Pencil className="h-4 w-4" aria-hidden="true" /> Изменить</button>
                    {!r.approved && <button type="button" disabled={busy} className={chip(false)} onClick={() => { if (window.confirm("Удалить этот черновик?")) run(() => deleteKidsTask(r.id), "Черновик удалён") }}><Trash2 className="h-4 w-4" aria-hidden="true" /> Удалить</button>}
                  </div>
                )}
              </article>
            ))}
          </section>
        )
      })}
    </div>
  )
}
