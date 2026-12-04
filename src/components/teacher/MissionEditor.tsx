"use client"

import Link from "next/link"
import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, Eye, EyeOff, Loader2, Pencil, Plus, Sparkles, Trash2, X } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { BLANK, type MissionContent } from "@/lib/missions"
import { deleteMission, generateMissionDraft, saveMission, setMissionActive } from "@/server/actions/missions"
import { KidsDuplicateButton } from "@/components/teacher/KidsDuplicateButton"

const field = "w-full rounded-[12px] border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-ink-3"
const he = cn(field, "font-hebrew text-[17px]")

/* ---------- List actions on the kids page ---------- */

export function MissionActions({ id, isActive }: { id: string; isActive: boolean }) {
  const [pending, start] = useTransition()
  const router = useRouter()
  const btn = "ds-press inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-2 hover:bg-neutral-soft hover:text-ink disabled:opacity-50"
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button type="button" disabled={pending} className={btn}
        title={isActive ? "Скрыть от учеников" : "Показывать ученикам"} aria-label={isActive ? "Скрыть от учеников" : "Показывать ученикам"}
        onClick={() => start(async () => {
          const res = await setMissionActive(id, !isActive)
          if (!res.success) toast.error(res.error ?? "Ошибка"); else router.refresh()
        })}>
        {isActive ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
      </button>
      <Link href={`/teacher/kids/missions/${id}`} className={btn} title="Редактировать" aria-label="Редактировать"><Pencil className="h-4 w-4" /></Link>
      <KidsDuplicateButton id={id} what="mission" />
      <Link href={`/teacher/kids/missions/${id}/play`} className={cn(btn, "w-auto px-3 text-xs font-medium")} title="Пройти как ученик">▶ Играть</Link>
    </div>
  )
}

/* ---------- Editor ---------- */

interface Initial {
  id?: string
  title: string
  place: string
  emoji: string
  topic: string
  sortOrder: number
  isActive: boolean
  content: MissionContent
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="mt-4 rounded-[24px] border border-line p-5">
      <p className="text-sm font-medium text-ink">{title}</p>
      {hint && <p className="text-xs text-ink-2">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

function Remove({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="ds-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-2 hover:text-rose-700">
      <X className="h-4 w-4" />
    </button>
  )
}

function Add({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="ds-press mt-3 inline-flex h-9 items-center gap-2 rounded-full border border-line px-4 text-sm text-ink hover:bg-neutral-soft">
      <Plus className="h-4 w-4" /> {children}
    </button>
  )
}

const splitOptions = (v: string) => v.split(",").map((x) => x.trim()).filter(Boolean)

export function MissionEditor({ initial }: { initial: Initial }) {
  const router = useRouter()
  const [title, setTitle] = useState(initial.title)
  const [place, setPlace] = useState(initial.place)
  const [emoji, setEmoji] = useState(initial.emoji)
  const [topic, setTopic] = useState(initial.topic)
  const [rulePlan, setRulePlan] = useState(initial.content.rule.title)
  const [sortOrder, setSortOrder] = useState(initial.sortOrder)
  const [isActive, setIsActive] = useState(initial.isActive)
  const [c, setC] = useState<MissionContent>(initial.content)
  const [generating, startGenerate] = useTransition()
  const [saving, startSave] = useTransition()

  const patch = <K extends keyof MissionContent>(key: K, value: MissionContent[K]) => setC((prev) => ({ ...prev, [key]: value }))
  const patchAt = <K extends "comic" | "words" | "phrases" | "gaps" | "dialog">(key: K, i: number, value: Partial<MissionContent[K][number]>) =>
    setC((prev) => ({ ...prev, [key]: (prev[key] as Array<MissionContent[K][number]>).map((x, j) => (j === i ? { ...x, ...value } : x)) }))
  const removeAt = (key: "comic" | "words" | "phrases" | "gaps" | "dialog", i: number) =>
    setC((prev) => ({ ...prev, [key]: (prev[key] as unknown[]).filter((_, j) => j !== i) }))
  const rule = c.rule
  const setRule = (value: Partial<MissionContent["rule"]>) => patch("rule", { ...rule, ...value })

  function generate() {
    if (!place.trim() || !topic.trim()) { toast.error("Напишите место и тему миссии"); return }
    if (c.words.length && !confirm("Заменить всё содержимое миссии миссией от ИИ?")) return
    startGenerate(async () => {
      const res = await generateMissionDraft(place, topic, rulePlan)
      if (!res.success) { toast.error(res.error); return }
      setC(res.data.content)
      if (!title.trim()) setTitle(res.data.title)
      if (!emoji.trim() || emoji === "🧭") setEmoji(res.data.emoji)
      toast.success("Миссия готова — проверьте иврит и сохраните")
    })
  }

  function save() {
    startSave(async () => {
      const res = await saveMission({ id: initial.id, title, place, emoji, topic, sortOrder, isActive, content: c })
      if (!res.success) { toast.error(res.error); return }
      toast.success("Миссия сохранена")
      router.push("/teacher/kids")
      router.refresh()
    })
  }

  function remove() {
    if (!initial.id || !confirm("Удалить миссию вместе с очками учеников за неё? Это нельзя отменить. Чтобы просто убрать миссию, скройте её.")) return
    startSave(async () => {
      const res = await deleteMission(initial.id!)
      if (!res.success) { toast.error(res.error ?? "Ошибка"); return }
      router.push("/teacher/kids")
      router.refresh()
    })
  }

  return (
    <div className="mx-auto max-w-4xl px-5 py-6 sm:px-8 sm:py-8">
      <Link href="/teacher/kids" className="ds-press inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-ink hover:bg-neutral-soft">
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" /> Детские уроки
      </Link>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-normal tracking-[-0.035em] text-ink">{initial.id ? "Миссия" : "Новая миссия"}</h1>
          <p className="text-sm text-ink-2">Для детей 9–12 лет: комикс → тренировка → диалог → правило дня → чтение по ролям → испытание на 60 секунд.</p>
        </div>
        {initial.id && (
          <div className="flex flex-wrap items-center gap-2">
            <KidsDuplicateButton id={initial.id} what="mission" className="h-10 border border-line px-4 text-sm" />
            <button type="button" onClick={remove} disabled={saving} className="ds-press inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-rose-700 hover:bg-rose-50">
              <Trash2 className="h-4 w-4" /> Удалить
            </button>
          </div>
        )}
      </div>

      <section className="mt-6 grid gap-4 rounded-[24px] border border-line p-5 sm:grid-cols-[80px_1fr_1fr_100px]">
        <label className="space-y-1.5"><span className="text-sm font-medium text-ink">Значок</span>
          <input value={emoji} onChange={(e) => setEmoji(e.target.value)} className={cn(field, "text-center text-[24px]")} aria-label="Эмодзи миссии" /></label>
        <label className="space-y-1.5"><span className="text-sm font-medium text-ink">Название</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="«Привет, Израиль!»" className={field} /></label>
        <label className="space-y-1.5"><span className="text-sm font-medium text-ink">Место</span>
          <input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Аэропорт" className={field} /></label>
        <label className="space-y-1.5"><span className="text-sm font-medium text-ink">Порядок</span>
          <input type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(parseInt(e.target.value) || 0)} className={field} /></label>
        <label className="space-y-1.5 sm:col-span-2"><span className="text-sm font-medium text-ink">Тема слов (для ИИ)</span>
          <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="знакомство: привет, как тебя зовут, чемодан…" className={field} /></label>
        <label className="space-y-1.5 sm:col-span-2"><span className="text-sm font-medium text-ink">Правило дня (для ИИ)</span>
          <input value={rulePlan} onChange={(e) => setRulePlan(e.target.value)} placeholder="זֶה и זֹאת" className={field} /></label>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-4">
          <button type="button" onClick={generate} disabled={generating}
            className="ds-press inline-flex h-10 items-center gap-2 rounded-full bg-lavgray px-5 text-sm font-medium text-ink hover:brightness-95 disabled:opacity-60">
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {generating ? "ИИ собирает миссию… (1–2 минуты)" : "Создать миссию с ИИ"}
          </button>
          <span className="text-xs text-ink-2">ИИ напишет комикс, слова, задания, диалог и правило. Всё можно поправить ниже.</span>
        </div>
      </section>

      <Section title="Завязка" hint="Одно предложение на русском: что происходит в этой главе.">
        <textarea value={c.scene} onChange={(e) => patch("scene", e.target.value)} rows={2} className={field} />
      </Section>

      <Section title="Комикс (5–6 реплик)" hint="Говорящий по-русски: Ноам, Майя, Продавец… Аватар подбирается по имени.">
        <ol className="space-y-2">
          {c.comic.map((l, i) => (
            <li key={i} className="grid gap-2 rounded-[16px] bg-neutral-soft/50 p-2.5 sm:grid-cols-[110px_1fr_auto]">
              <input value={l.speaker} onChange={(e) => patchAt("comic", i, { speaker: e.target.value })} placeholder="Ноам" className={field} />
              <input dir="rtl" value={l.he} onChange={(e) => patchAt("comic", i, { he: e.target.value })} placeholder="Реплика на иврите" className={he} />
              <Remove onClick={() => removeAt("comic", i)} label="Удалить реплику" />
              <input value={l.translit} onChange={(e) => patchAt("comic", i, { translit: e.target.value })} placeholder="Чтение" className={cn(field, "sm:col-start-2")} />
              <input value={l.ru} onChange={(e) => patchAt("comic", i, { ru: e.target.value })} placeholder="Перевод" className={cn(field, "sm:col-start-2")} />
            </li>
          ))}
        </ol>
        <Add onClick={() => patch("comic", [...c.comic, { speaker: "Ноам", he: "", translit: "", ru: "" }])}>Реплика</Add>
      </Section>

      <Section title="Слова миссии (8)" hint="Эмодзи, слово с огласовками, чтение, перевод.">
        <ol className="space-y-2">
          {c.words.map((w, i) => (
            <li key={i} className="grid grid-cols-[60px_1fr_auto] gap-2 rounded-[16px] bg-neutral-soft/50 p-2.5 sm:grid-cols-[60px_1.2fr_1fr_1fr_auto]">
              <input value={w.emoji} onChange={(e) => patchAt("words", i, { emoji: e.target.value })} aria-label="Эмодзи" className={cn(field, "text-center text-[22px]")} />
              <input dir="rtl" value={w.he} onChange={(e) => patchAt("words", i, { he: e.target.value })} placeholder="Слово" className={he} />
              <span className="sm:order-last"><Remove onClick={() => removeAt("words", i)} label="Удалить слово" /></span>
              <input value={w.translit} onChange={(e) => patchAt("words", i, { translit: e.target.value })} placeholder="Чтение" className={cn(field, "col-span-2 sm:col-span-1")} />
              <input value={w.ru} onChange={(e) => patchAt("words", i, { ru: e.target.value })} placeholder="Перевод" className={field} />
            </li>
          ))}
        </ol>
        <Add onClick={() => patch("words", [...c.words, { he: "", translit: "", ru: "", emoji: "" }])}>Слово</Add>
      </Section>

      <Section title="Фразы для «Переведи на иврит» (4)" hint="3–5 слов через пробел, без точки в конце.">
        <ol className="space-y-2">
          {c.phrases.map((p, i) => (
            <li key={i} className="grid gap-2 rounded-[16px] bg-neutral-soft/50 p-2.5 sm:grid-cols-[1.4fr_1fr_1fr_auto]">
              <input dir="rtl" value={p.he} onChange={(e) => patchAt("phrases", i, { he: e.target.value })} placeholder="Фраза" className={he} />
              <input value={p.translit} onChange={(e) => patchAt("phrases", i, { translit: e.target.value })} placeholder="Чтение" className={field} />
              <input value={p.ru} onChange={(e) => patchAt("phrases", i, { ru: e.target.value })} placeholder="Перевод" className={field} />
              <Remove onClick={() => removeAt("phrases", i)} label="Удалить фразу" />
            </li>
          ))}
        </ol>
        <Add onClick={() => patch("phrases", [...c.phrases, { he: "", translit: "", ru: "" }])}>Фраза</Add>
      </Section>

      <Section title="Вставь слово (4)" hint={`В предложении на месте пропуска — ${BLANK} (три подчёркивания). Варианты через запятую, правильный — среди них.`}>
        <ol className="space-y-2">
          {c.gaps.map((g, i) => (
            <li key={i} className="grid gap-2 rounded-[16px] bg-neutral-soft/50 p-2.5 sm:grid-cols-[1.4fr_1fr_auto]">
              <input dir="rtl" value={g.he} onChange={(e) => patchAt("gaps", i, { he: e.target.value })} placeholder={`Предложение с ${BLANK}`} className={he} />
              <input value={g.ru} onChange={(e) => patchAt("gaps", i, { ru: e.target.value })} placeholder="Перевод" className={field} />
              <Remove onClick={() => removeAt("gaps", i)} label="Удалить" />
              <input dir="rtl" value={g.answer} onChange={(e) => patchAt("gaps", i, { answer: e.target.value })} placeholder="Правильное слово" className={he} />
              <input dir="rtl" value={g.options.join(", ")} onChange={(e) => patchAt("gaps", i, { options: splitOptions(e.target.value) })} placeholder="Варианты через запятую" className={he} />
            </li>
          ))}
        </ol>
        <Add onClick={() => patch("gaps", [...c.gaps, { he: "", answer: "", options: [], ru: "" }])}>Предложение</Add>
      </Section>

      <Section title="Диалог (4 хода)" hint="Персонаж говорит, ученик выбирает ответ. Отметьте кружком подходящий ответ.">
        <ol className="space-y-3">
          {c.dialog.map((t, i) => (
            <li key={i} className="rounded-[16px] bg-neutral-soft/50 p-2.5">
              <div className="grid gap-2 sm:grid-cols-[110px_1fr_auto]">
                <input value={t.speaker} onChange={(e) => patchAt("dialog", i, { speaker: e.target.value })} placeholder="Майя" className={field} />
                <input dir="rtl" value={t.he} onChange={(e) => patchAt("dialog", i, { he: e.target.value })} placeholder="Что говорит персонаж" className={he} />
                <Remove onClick={() => removeAt("dialog", i)} label="Удалить ход" />
                <input value={t.translit} onChange={(e) => patchAt("dialog", i, { translit: e.target.value })} placeholder="Чтение" className={cn(field, "sm:col-start-2")} />
                <input value={t.ru} onChange={(e) => patchAt("dialog", i, { ru: e.target.value })} placeholder="Перевод" className={cn(field, "sm:col-start-2")} />
              </div>
              <div className="mt-2 space-y-2 ps-2">
                {t.replies.map((r, k) => (
                  <div key={k} className="flex items-center gap-2">
                    <input type="radio" name={`dialog-${i}`} checked={r.correct} aria-label="Подходящий ответ" className="h-4 w-4 accent-[#171717]"
                      onChange={() => patchAt("dialog", i, { replies: t.replies.map((x, m) => ({ ...x, correct: m === k })) })} />
                    <input dir="rtl" value={r.he} onChange={(e) => patchAt("dialog", i, { replies: t.replies.map((x, m) => (m === k ? { ...x, he: e.target.value } : x)) })} placeholder="Ответ на иврите" className={he} />
                    <input value={r.ru} onChange={(e) => patchAt("dialog", i, { replies: t.replies.map((x, m) => (m === k ? { ...x, ru: e.target.value } : x)) })} placeholder="Перевод" className={field} />
                    {t.replies.length > 2 && <Remove onClick={() => patchAt("dialog", i, { replies: t.replies.filter((_, m) => m !== k) })} label="Удалить ответ" />}
                  </div>
                ))}
                {t.replies.length < 4 && (
                  <button type="button" onClick={() => patchAt("dialog", i, { replies: [...t.replies, { he: "", ru: "", correct: false }] })} className="text-xs font-medium text-ink-2 hover:text-ink">+ ответ</button>
                )}
              </div>
            </li>
          ))}
        </ol>
        <Add onClick={() => patch("dialog", [...c.dialog, { speaker: "Майя", he: "", translit: "", ru: "", replies: [{ he: "", ru: "", correct: true }, { he: "", ru: "", correct: false }, { he: "", ru: "", correct: false }] }])}>Ход диалога</Add>
      </Section>

      <Section title="Правило дня" hint="Коротко: название, 1–2 предложения объяснения, примеры и 5 заданий.">
        <div className="grid gap-2">
          <input value={rule.title} onChange={(e) => setRule({ title: e.target.value })} placeholder="Например: זֶה и זֹאת" className={field} />
          <textarea value={rule.explanation} onChange={(e) => setRule({ explanation: e.target.value })} rows={2} placeholder="Объяснение" className={field} />
        </div>
        <p className="mt-3 text-xs font-medium text-ink-2">Примеры</p>
        <ol className="mt-1 space-y-2">
          {rule.examples.map((e, i) => (
            <li key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2">
              <input dir="rtl" value={e.he} onChange={(ev) => setRule({ examples: rule.examples.map((x, j) => (j === i ? { ...x, he: ev.target.value } : x)) })} placeholder="Пример" className={he} />
              <input value={e.ru} onChange={(ev) => setRule({ examples: rule.examples.map((x, j) => (j === i ? { ...x, ru: ev.target.value } : x)) })} placeholder="Перевод" className={field} />
              <Remove onClick={() => setRule({ examples: rule.examples.filter((_, j) => j !== i) })} label="Удалить пример" />
            </li>
          ))}
        </ol>
        <Add onClick={() => setRule({ examples: [...rule.examples, { he: "", ru: "" }] })}>Пример</Add>
        <p className="mt-4 text-xs font-medium text-ink-2">Задания (варианты через запятую)</p>
        <ol className="mt-1 space-y-2">
          {rule.tasks.map((t, i) => (
            <li key={i} className="grid gap-2 rounded-[16px] bg-neutral-soft/50 p-2.5 sm:grid-cols-[1.4fr_1fr_0.8fr_auto]">
              <input value={t.question} onChange={(e) => setRule({ tasks: rule.tasks.map((x, j) => (j === i ? { ...x, question: e.target.value } : x)) })} placeholder="Вопрос" className={field} />
              <input dir="auto" value={t.options.join(", ")} onChange={(e) => setRule({ tasks: rule.tasks.map((x, j) => (j === i ? { ...x, options: splitOptions(e.target.value) } : x)) })} placeholder="Варианты" className={field} />
              <select value={t.answer} onChange={(e) => setRule({ tasks: rule.tasks.map((x, j) => (j === i ? { ...x, answer: e.target.value } : x)) })} className={field} aria-label="Правильный ответ">
                <option value="">— ответ —</option>
                {t.options.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
              <Remove onClick={() => setRule({ tasks: rule.tasks.filter((_, j) => j !== i) })} label="Удалить задание" />
            </li>
          ))}
        </ol>
        <Add onClick={() => setRule({ tasks: [...rule.tasks, { question: "", options: [], answer: "" }] })}>Задание</Add>
      </Section>

      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button type="button" onClick={save} disabled={saving || generating}
          className="ds-press inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-sm font-medium text-white hover:bg-ink-hover disabled:opacity-60">
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Сохранить миссию
        </button>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 accent-[#171717]" />
          Показывать ученикам
        </label>
      </div>
    </div>
  )
}
