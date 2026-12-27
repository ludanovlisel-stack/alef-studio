"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Loader2, Plus, Save, Sparkles, Trash2, Volume2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input, Textarea } from "@/components/ui/input"
import { lineVoice, talkAudioKey, talkUnvoiced, type Talk, type TalkPhrase, type TalkPlan, type TalkQuestion, type TalkScene, type TalkText, type TalkVoice } from "@/lib/talk"
import { saveTalk, voiceTalk, writeTalkWithChatGPT } from "@/server/actions/talk"

const icon = "ds-press lx-btn-ghost inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full disabled:opacity-40"
const NEW_PHRASE: TalkPhrase = { he: "", heF: "", ru: "" }
const NEW_QUESTION: TalkQuestion = { ...NEW_PHRASE, hint: "", answer: "", answerF: "", answerRu: "" }

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return <label className={`block min-w-0 space-y-1 ${className ?? ""}`}><span className="block text-label text-muted-foreground">{label}</span>{children}</label>
}

/** The conversation lesson as the teacher corrects it: every phrase, the woman's form beside the man's, sound per phrase */
export function TalkEditor({ lessonId, talk, plan, words, readOnly = false }: { lessonId: string; talk: Talk | null; plan: TalkPlan | null; words: string[]; readOnly?: boolean }) {
  const router = useRouter()
  const [t, setT] = useState<TalkText | null>(talk)
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState<"save" | "write" | "voice" | null>(null)
  const [left, setLeft] = useState<number | null>(null)
  const [aiOpen, setAiOpen] = useState(!talk)
  const [wish, setWish] = useState("")
  const unvoiced = talk ? talkUnvoiced(talk, words).length : 0

  const set = (p: Partial<TalkText>) => { setT((x) => (x ? { ...x, ...p } : x)); setDirty(true) }
  const at = <T,>(list: T[], i: number, p: Partial<T>) => list.map((x, j) => (j === i ? { ...x, ...p } : x))
  const without = <T,>(list: T[], i: number) => list.filter((_, j) => j !== i)

  async function save() {
    if (!t) return
    setBusy("save")
    const res = await saveTalk(lessonId, { goal: t.goal, phrases: t.phrases, grammar: t.grammar, questions: t.questions, scenes: t.scenes, home: t.home }).catch(() => ({ success: false as const, error: "Проверьте интернет и попробуйте ещё раз" }))
    setBusy(null)
    if (!res.success) return void toast.error(res.error)
    setDirty(false)
    toast.success("Урок сохранён")
    router.refresh()
  }

  async function write() {
    if (talk && !window.confirm("Написать урок заново? Нынешний текст заменится новым.")) return
    setBusy("write")
    const res = await writeTalkWithChatGPT(lessonId, wish).catch(() => ({ success: false as const, error: "ChatGPT не ответил. Обновите страницу: урок мог сохраниться" }))
    if (!res.success) { setBusy(null); return void toast.error(res.error) }
    // The new text comes from the server: the whole form starts again with it
    window.location.reload()
  }

  async function voiceAll() {
    setBusy("voice")
    setLeft(unvoiced)
    for (;;) {
      const res = await voiceTalk(lessonId).catch(() => ({ success: false as const, error: "Озвучка прервалась. Нажмите ещё раз, готовые фразы сохранились" }))
      if (!res.success) { toast.error(res.error); break }
      setLeft(res.left)
      if (!res.left) { toast.success("Урок озвучен"); break }
    }
    setBusy(null); setLeft(null)
    router.refresh()
  }

  const sound = (text: string, voice: TalkVoice = "nova") => {
    const url = talk?.audio[talkAudioKey(text, voice)]
    return url ? <button type="button" className={icon} aria-label={`Послушать: ${text}`} title="Послушать" onClick={() => void new Audio(url).play().catch(() => toast.error("Звук не загрузился"))}><Volume2 className="h-4 w-4" /></button> : null
  }
  const he = (label: string, value: string, onChange: (v: string) => void) => (
    <div className="flex items-end gap-2">
      <Field label={label} className="flex-1"><Input className="hebrew-text text-lead" dir="rtl" lang="he" value={value} disabled={readOnly} onChange={(e) => onChange(e.target.value)} /></Field>
      {value && sound(value)}
    </div>
  )
  const ru = (label: string, value: string, onChange: (v: string) => void) => <Field label={label}><Input value={value} disabled={readOnly} onChange={(e) => onChange(e.target.value)} /></Field>
  const remove = (label: string, onClick: () => void) => readOnly ? null : <button type="button" className={icon} aria-label={label} title={label} onClick={onClick}><Trash2 className="h-4 w-4" /></button>
  const add = (label: string, onClick: () => void) => readOnly ? null : <Button type="button" variant="outline" onClick={onClick}><Plus className="me-2 h-4 w-4" aria-hidden="true" />{label}</Button>

  const phraseRows = (list: TalkPhrase[], onChange: (l: TalkPhrase[]) => void) => list.map((p, i) => (
    <div key={i} className="space-y-3 rounded-card border bg-card p-4">
      <div className="flex items-center justify-between"><span className="text-label text-muted-foreground">Фраза {i + 1}</span>{remove(`Удалить фразу ${i + 1}`, () => onChange(without(list, i)))}</div>
      <div className="grid gap-3 md:grid-cols-2">
        {he("Говорит мужчина", p.he, (v) => onChange(at(list, i, { he: v })))}
        {he("Говорит женщина (пусто, если так же)", p.heF, (v) => onChange(at(list, i, { heF: v })))}
      </div>
      {ru("Перевод (разные слова через черту: устал/устала)", p.ru, (v) => onChange(at(list, i, { ru: v })))}
    </div>
  ))

  const questionRows = (list: TalkQuestion[], onChange: (l: TalkQuestion[]) => void) => list.map((q, i) => (
    <div key={i} className="space-y-3 rounded-card border bg-card p-4">
      <div className="flex items-center justify-between"><span className="text-label text-muted-foreground">Вопрос {i + 1}</span>{remove(`Удалить вопрос ${i + 1}`, () => onChange(without(list, i)))}</div>
      <div className="grid gap-3 md:grid-cols-2">
        {he("Вопрос мужчине", q.he, (v) => onChange(at(list, i, { he: v })))}
        {he("Вопрос женщине (пусто, если так же)", q.heF, (v) => onChange(at(list, i, { heF: v })))}
        {ru("Перевод вопроса", q.ru, (v) => onChange(at(list, i, { ru: v })))}
        {ru("О чём сказать", q.hint, (v) => onChange(at(list, i, { hint: v })))}
        {he("Пример ответа: мужчина", q.answer, (v) => onChange(at(list, i, { answer: v })))}
        {he("Пример ответа: женщина (пусто, если так же)", q.answerF, (v) => onChange(at(list, i, { answerF: v })))}
      </div>
      {ru("Перевод ответа", q.answerRu, (v) => onChange(at(list, i, { answerRu: v })))}
    </div>
  ))

  const sceneRow = (s: TalkScene, i: number) => {
    const upd = (p: Partial<TalkScene>) => set({ scenes: at(t!.scenes, i, p) })
    return (
      <div key={i} className="space-y-3 rounded-card border bg-card p-4">
        <div className="flex items-center justify-between"><span className="text-label text-muted-foreground">Сценка {i + 1}</span>{remove(`Удалить сценку ${i + 1}`, () => set({ scenes: without(t!.scenes, i) }))}</div>
        <div className="grid gap-3 md:grid-cols-2">
          {ru("Название", s.title, (v) => upd({ title: v }))}
          {ru("Где и что происходит", s.place, (v) => upd({ place: v }))}
          {ru("Женская роль", s.roleA, (v) => upd({ roleA: v }))}
          {ru("Мужская роль", s.roleB, (v) => upd({ roleB: v }))}
        </div>
        <ol className="space-y-3">
          {s.lines.map((l, j) => (
            <li key={j} className="space-y-2 border-t pt-3">
              <div className="flex items-center gap-2">
                <button type="button" disabled={readOnly} className="ds-press lx-btn-ghost inline-flex min-h-11 items-center rounded-full px-4 text-small" title="Поменять, кто говорит" onClick={() => upd({ lines: at(s.lines, j, { role: l.role === "a" ? "b" : "a" }) })}>{l.role === "a" ? s.roleA : s.roleB}</button>
                <span className="flex-1" />
                {sound(l.he, lineVoice(l.role))}
                {remove(`Удалить реплику ${j + 1}`, () => upd({ lines: without(s.lines, j) }))}
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <Input className="hebrew-text text-lead" dir="rtl" lang="he" aria-label={`Реплика ${j + 1} на иврите`} value={l.he} disabled={readOnly} onChange={(e) => upd({ lines: at(s.lines, j, { he: e.target.value }) })} />
                <Input aria-label={`Реплика ${j + 1}, перевод`} value={l.ru} disabled={readOnly} onChange={(e) => upd({ lines: at(s.lines, j, { ru: e.target.value }) })} />
              </div>
            </li>
          ))}
        </ol>
        {add("Реплика", () => upd({ lines: [...s.lines, { role: s.lines.at(-1)?.role === "a" ? "b" : "a", he: "", ru: "" }] }))}
      </div>
    )
  }

  const h = "text-lead font-semibold text-foreground"
  return (
    <div className="space-y-6">
      {!readOnly && (
        <div className="space-y-3 rounded-card border bg-card p-4">
          {plan && <p className="text-small text-foreground">Тема: {plan.topic}. Грамматика: {plan.grammar}.</p>}
          <div className="flex flex-wrap gap-2">
            {t && <Button onClick={save} disabled={!!busy || !dirty}>{busy === "save" ? <Loader2 className="me-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="me-2 h-4 w-4" aria-hidden="true" />}{dirty ? "Сохранить изменения" : "Сохранено"}</Button>}
            {talk && (unvoiced > 0 || busy === "voice") && <Button variant="outline" onClick={voiceAll} disabled={!!busy || dirty} title={dirty ? "Сначала сохраните изменения" : undefined}>{busy === "voice" ? <Loader2 className="me-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Volume2 className="me-2 h-4 w-4" aria-hidden="true" />}{busy === "voice" ? `Озвучиваю, осталось ${left ?? unvoiced}` : `Озвучить ${unvoiced} фраз, платно`}</Button>}
            {talk && <Button variant="outline" onClick={() => setAiOpen(!aiOpen)} aria-expanded={aiOpen} disabled={!!busy}><Sparkles className="me-2 h-4 w-4" aria-hidden="true" />Написать заново</Button>}
          </div>
          {talk && !unvoiced && busy !== "voice" && <p className="text-small text-muted-foreground">Все фразы озвучены</p>}
          {aiOpen && (
            <div className="space-y-3 border-t pt-3">
              <Field label="Пожелание для ChatGPT (можно оставить пустым)"><Textarea rows={2} value={wish} onChange={(e) => setWish(e.target.value)} /></Field>
              <p className="text-small text-muted-foreground">Один платный запрос. Ученики увидят урок только после публикации.</p>
              <Button onClick={write} disabled={!!busy}>{busy === "write" && <Loader2 className="me-2 h-4 w-4 animate-spin" aria-hidden="true" />}{busy === "write" ? "ChatGPT пишет, это пара минут…" : "Написать урок"}</Button>
            </div>
          )}
        </div>
      )}
      {t && (
        <>
          {ru("Что получится после урока", t.goal, (v) => set({ goal: v }))}
          <section className="space-y-3"><h2 className={h}>Слушай и повторяй</h2>{phraseRows(t.phrases, (phrases) => set({ phrases }))}{add("Фраза", () => set({ phrases: [...t.phrases, NEW_PHRASE] }))}</section>
          <section className="space-y-3">
            <h2 className={h}>Как сказать</h2>
            {ru("Заголовок", t.grammar.title, (v) => set({ grammar: { ...t.grammar, title: v } }))}
            <Field label="Объяснение"><Textarea rows={2} value={t.grammar.text} disabled={readOnly} onChange={(e) => set({ grammar: { ...t.grammar, text: e.target.value } })} /></Field>
            {phraseRows(t.grammar.examples, (examples) => set({ grammar: { ...t.grammar, examples } }))}
            {add("Пример", () => set({ grammar: { ...t.grammar, examples: [...t.grammar.examples, NEW_PHRASE] } }))}
          </section>
          <section className="space-y-3"><h2 className={h}>Вопросы и ответы</h2>{questionRows(t.questions, (questions) => set({ questions }))}{add("Вопрос", () => set({ questions: [...t.questions, NEW_QUESTION] }))}</section>
          <section className="space-y-3"><h2 className={h}>Сценки по ролям</h2>{t.scenes.map(sceneRow)}{add("Сценка", () => set({ scenes: [...t.scenes, { title: "", place: "", roleA: "Она", roleB: "Он", lines: [{ role: "a", he: "", ru: "" }] }] }))}</section>
          <section className="space-y-3"><h2 className={h}>Ответ голосом дома</h2>{questionRows(t.home, (home) => set({ home }))}{add("Вопрос для дома", () => set({ home: [...t.home, NEW_QUESTION] }))}</section>
        </>
      )}
    </div>
  )
}
