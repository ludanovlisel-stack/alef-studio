"use client"

import Link from "next/link"
import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, Eye, EyeOff, Loader2, Pencil, Plus, Sparkles, Trash2, X } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import type { KidsWord } from "@/lib/kids"
import { KIDS_LETTERS } from "@/lib/kids-letters"
import { KidsDuplicateButton } from "@/components/teacher/KidsDuplicateButton"
import {
  deleteKidsLesson, generateKidsFullDraft, generateKidsPhrasesDraft, saveKidsLesson, setKidsLessonActive, setStudentKidAge, setStudentKidMode,
} from "@/server/actions/kids"

/* ---------- Student page: kid mode switch ---------- */

export function KidModeToggle({ studentId, isKid, kidAge = "young" }: { studentId: string; isKid: boolean; kidAge?: string }) {
  const [on, setOn] = useState(isKid)
  const [age, setAge] = useState<"young" | "older" | "teen">(kidAge === "older" || kidAge === "teen" ? kidAge : "young")
  const [pending, start] = useTransition()
  function chooseAge(next: "young" | "older" | "teen") {
    if (next === age) return
    start(async () => {
      const res = await setStudentKidAge(studentId, next)
      if (!res.success) { toast.error(res.error ?? "Не удалось сохранить"); return }
      setAge(next)
      toast.success(next === "teen" ? "9–12 лет: миссии «Путешествие по Израилю»" : next === "older" ? "6–8 лет, уже читает: слоги, слова и «собери фразу»" : "6–8 лет, ещё не читает: картинки, под словами — чтение русскими буквами")
    })
  }
  function toggle() {
    const next = !on
    start(async () => {
      const res = await setStudentKidMode(studentId, next)
      if (!res.success) { toast.error(res.error ?? "Не удалось сохранить"); return }
      setOn(next)
      toast.success(next ? "Детский режим включён" : "Детский режим выключен")
    })
  }
  return (
    <div className="space-y-3">
      <button type="button" role="switch" aria-checked={on} onClick={toggle} disabled={pending} className="flex items-center gap-3 text-start">
        <span className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", on ? "bg-emerald-500" : "bg-ink-3/40", pending && "opacity-60")}>
          <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[inset-inline-start]", on ? "start-[22px]" : "start-0.5")} />
        </span>
        <span className="text-sm font-medium text-foreground">{on ? "Включён: ученик видит детские уроки-игры" : "Выключен: обычный кабинет"}</span>
      </button>
      {on && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Возраст:</span>
          {([["young", "6–8 лет · ещё не читает"], ["older", "6–8 лет · уже читает"], ["teen", "9–12 лет · миссии"]] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={age === value}
              disabled={pending}
              onClick={() => chooseAge(value)}
              className={cn("rounded-full border px-3 py-1.5 text-xs font-medium", age === value ? "border-ink bg-ink text-white" : "border-line text-foreground hover:bg-neutral-soft")}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/* ---------- Lesson list actions ---------- */

export function KidsLessonActions({ id, isActive }: { id: string; isActive: boolean }) {
  const [pending, start] = useTransition()
  const router = useRouter()
  const btn = "ds-press inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-2 hover:bg-neutral-soft hover:text-ink disabled:opacity-50"
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button type="button" disabled={pending} className={btn}
        title={isActive ? "Скрыть от детей" : "Показывать детям"} aria-label={isActive ? "Скрыть от детей" : "Показывать детям"}
        onClick={() => start(async () => {
          const res = await setKidsLessonActive(id, !isActive)
          if (!res.success) toast.error(res.error ?? "Ошибка"); else router.refresh()
        })}>
        {isActive ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
      </button>
      <Link href={`/teacher/kids/${id}`} className={btn} title="Редактировать" aria-label="Редактировать"><Pencil className="h-4 w-4" /></Link>
      <KidsDuplicateButton id={id} what="lesson" />
      <Link href={`/teacher/kids/${id}/play`} className={cn(btn, "w-auto px-3 text-xs font-medium")} title="Попробовать как ребёнок">▶ Играть</Link>
    </div>
  )
}

/* ---------- Editor ---------- */

interface Initial {
  id?: string
  phrases?: KidsWord[]
  kind: "words" | "letters"
  letters: string[]
  title: string
  emoji: string
  topic: string
  sortOrder: number
  words: KidsWord[]
  isActive: boolean
}

const field = "w-full rounded-[14px] border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-ink-3"
const emptyWord = (): KidsWord => ({ he: "", translit: "", ru: "", emoji: "" })

export function KidsLessonEditor({ initial }: { initial: Initial }) {
  const router = useRouter()
  const [title, setTitle] = useState(initial.title)
  const [emoji, setEmoji] = useState(initial.emoji)
  const [topic, setTopic] = useState(initial.topic)
  const [sortOrder, setSortOrder] = useState(initial.sortOrder)
  const [words, setWords] = useState<KidsWord[]>(initial.words.length ? initial.words : [emptyWord(), emptyWord(), emptyWord()])
  const [isActive, setIsActive] = useState(initial.isActive)
  const [phrases, setPhrases] = useState<KidsWord[]>(initial.phrases ?? [])
  const [letters, setLetters] = useState<string[]>(initial.letters)
  const isLetters = initial.kind === "letters"
  const [generating, startGenerate] = useTransition()
  const [saving, startSave] = useTransition()

  const setWord = (i: number, patch: Partial<KidsWord>) => setWords((l) => l.map((w, j) => (j === i ? { ...w, ...patch } : w)))

  function generate() {
    if (!topic.trim()) { toast.error("Сначала напишите тему урока"); return }
    if ((words.some((w) => w.he.trim()) || phrases.some((p) => p.he.trim())) && !confirm("Заменить слова и фразы урока уроком от ИИ?")) return
    startGenerate(async () => {
      const res = await generateKidsFullDraft(topic)
      if (!res.success) { toast.error(res.error); return }
      setWords(res.data.words)
      setPhrases(res.data.phrases)
      if (!title.trim() || /\(копия\)$/.test(title)) setTitle(res.data.title)
      if (!emoji.trim() || emoji === "⭐") setEmoji(res.data.emoji)
      toast.success("Урок готов — проверьте иврит, картинки и перевод, потом нажмите «Сохранить урок»", { duration: 8000 })
    })
  }

  const setPhrase = (i: number, patch: Partial<KidsWord>) => setPhrases((l) => l.map((p, j) => (j === i ? { ...p, ...patch } : p)))

  function generatePhrases() {
    if (phrases.some((p) => p.he.trim()) && !confirm("Заменить фразы урока фразами от ИИ?")) return
    startGenerate(async () => {
      const res = await generateKidsPhrasesDraft(words)
      if (!res.success) { toast.error(res.error); return }
      setPhrases(res.data)
      toast.success("Фразы готовы — проверьте их и сохраните")
    })
  }

  function save() {
    startSave(async () => {
      const res = await saveKidsLesson({ id: initial.id, kind: initial.kind, letters, title, emoji, topic, sortOrder, words, phrases, isActive })
      if (!res.success) { toast.error(res.error); return }
      toast.success("Урок сохранён")
      router.push("/teacher/kids")
      router.refresh()
    })
  }

  function remove() {
    if (!initial.id || !confirm("Удалить урок вместе со звёздами детей за него? Это нельзя отменить. Чтобы просто убрать урок, скройте его.")) return
    startSave(async () => {
      const res = await deleteKidsLesson(initial.id!)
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
        <h1 className="text-[28px] font-normal tracking-[-0.035em] text-ink">{isLetters ? (initial.id ? "Урок с буквами" : "Новый урок с буквами") : initial.id ? "Детский урок" : "Новый детский урок"}</h1>
        {initial.id && (
          <div className="flex flex-wrap items-center gap-2">
            <KidsDuplicateButton id={initial.id} what="lesson" className="h-10 border border-line px-4 text-sm" />
            <button type="button" onClick={remove} disabled={saving} className="ds-press inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-rose-700 hover:bg-rose-50">
              <Trash2 className="h-4 w-4" /> Удалить
            </button>
          </div>
        )}
      </div>

      <section className="mt-6 grid gap-4 rounded-[24px] border border-line p-5 sm:grid-cols-[90px_1fr_110px]">
        <label className="space-y-1.5">
          <span className="text-sm font-medium text-ink">Значок</span>
          <input value={emoji} onChange={(e) => setEmoji(e.target.value)} className={cn(field, "text-center text-[26px]")} aria-label="Эмодзи урока" />
        </label>
        <label className="space-y-1.5">
          <span className="text-sm font-medium text-ink">Название (видят дети)</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Например: «Животные на ферме»" className={field} />
        </label>
        <label className="space-y-1.5">
          <span className="text-sm font-medium text-ink">Порядок</span>
          <input type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(parseInt(e.target.value) || 0)} className={field} />
        </label>
        {!isLetters && <div className="space-y-1.5 rounded-[18px] bg-lavgray/40 p-4 sm:col-span-3">
          <label htmlFor="kids-topic" className="text-sm font-medium text-ink">Сделать урок с ИИ</label>
          <p className="text-xs text-ink-2">
            Напишите тему — ИИ подберёт 10 слов с картинками, чтение русскими буквами, перевод, фразы для читающих детей и название.
            Потом проверьте иврит ниже и нажмите «Сохранить урок». Можно и без ИИ: просто заполните слова сами.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <input id="kids-topic" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Например: «животные на ферме», «одежда», «на кухне»" className={cn(field, "flex-1")} />
            <button type="button" onClick={generate} disabled={generating}
              className="ds-press inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-white hover:bg-ink-hover disabled:opacity-60">
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {generating ? "ИИ делает урок… (около минуты)" : "Сделать урок с ИИ"}
            </button>
          </div>
        </div>}
      </section>

      {isLetters ? (
        <section className="mt-4 rounded-[24px] border border-line p-5">
          <p className="text-sm font-medium text-ink">Буквы урока (лучше 3–4)</p>
          <p className="text-xs text-ink-2">
            Для каждой буквы уже есть название, звук и слово-картинка (например, א — 🦁 אַרְיֵה). Из них собираются игры:
            знакомство, «нарисуй букву», «найди букву», «как зовут букву?», «с какой буквы начинается?», «правда или нет», пары и шарики — в трёх частях с разминками.
          </p>
          <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8" dir="rtl">
            {KIDS_LETTERS.map((l) => {
              const on = letters.includes(l.letter)
              return (
                <button
                  key={l.letter}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setLetters((cur) => (on ? cur.filter((x) => x !== l.letter) : [...cur, l.letter]))}
                  className={cn("ds-press flex flex-col items-center rounded-[16px] border-2 py-2", on ? "border-ink bg-ink text-white" : "border-line text-ink hover:bg-neutral-soft")}
                >
                  <span className="font-hebrew text-[28px] leading-tight">{l.letter}</span>
                  <span className="text-[11px]" dir="ltr">{l.name} {l.word.emoji}</span>
                </button>
              )
            })}
          </div>
        </section>
      ) : (
      <section className="mt-4 rounded-[24px] border border-line p-5">
        <p className="text-sm font-medium text-ink">Слова урока (лучше 10 — на урок 45–60 минут)</p>
        <p className="text-xs text-ink-2">
          Картинка — один эмодзи (на Windows: Win + . , на телефоне — с клавиатуры эмодзи). Из этих слов автоматически собираются игры:
          знакомство, «найди картинку», «правда или нет», «скажи вслух», «пары», «как это на иврите?», «лопни шарик» — в трёх частях с разминками.
        </p>
        <ol className="mt-3 space-y-2">
          {words.map((w, i) => (
            <li key={i} className="grid grid-cols-[64px_1fr_auto] items-start gap-2 rounded-[18px] bg-neutral-soft/50 p-2.5 sm:grid-cols-[64px_1.2fr_1fr_1fr_auto]">
              <input value={w.emoji} onChange={(e) => setWord(i, { emoji: e.target.value })} aria-label="Картинка (эмодзи)" placeholder="🐶" className={cn(field, "h-12 text-center text-[26px]")} />
              <input dir="rtl" value={w.he} onChange={(e) => setWord(i, { he: e.target.value })} placeholder="Слово на иврите" className={cn(field, "h-12 font-hebrew text-lg")} />
              <button type="button" onClick={() => setWords((l) => l.filter((_, j) => j !== i))} aria-label="Удалить слово"
                className="ds-press inline-flex h-12 w-9 items-center justify-center rounded-full text-ink-2 hover:text-rose-700 sm:order-last">
                <X className="h-4 w-4" />
              </button>
              <input value={w.translit} onChange={(e) => setWord(i, { translit: e.target.value })} placeholder="Чтение: ке́лев" className={cn(field, "col-span-2 h-12 sm:col-span-1")} />
              <input value={w.ru} onChange={(e) => setWord(i, { ru: e.target.value })} placeholder="Перевод" className={cn(field, "h-12")} />
            </li>
          ))}
        </ol>
        {words.length < 12 && (
          <button type="button" onClick={() => setWords((l) => [...l, emptyWord()])}
            className="ds-press mt-3 inline-flex h-9 items-center gap-2 rounded-full border border-line px-4 text-sm text-ink hover:bg-neutral-soft">
            <Plus className="h-4 w-4" /> Слово
          </button>
        )}
      </section>
      )}

      {!isLetters && (
        <section className="mt-4 rounded-[24px] border border-line p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-ink">Фразы для детей, которые уже читают (лучше 6)</p>
              <p className="text-xs text-ink-2">
                Для игры «собери фразу»: ребёнок складывает слова на иврите по порядку. Слова во фразе — через пробел, 2–4 слова.
                Дети, которые ещё не читают, фразы не видят.
              </p>
            </div>
            <button type="button" onClick={generatePhrases} disabled={generating}
              className="ds-press inline-flex h-10 items-center gap-2 rounded-full bg-lavgray px-5 text-sm font-medium text-ink hover:brightness-95 disabled:opacity-60">
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {generating ? "Придумываю…" : "Придумать фразы с ИИ"}
            </button>
          </div>
          <ol className="mt-3 space-y-2">
            {phrases.map((p, i) => (
              <li key={i} className="grid grid-cols-[64px_1fr_auto] items-start gap-2 rounded-[18px] bg-neutral-soft/50 p-2.5 sm:grid-cols-[64px_1.4fr_1fr_1fr_auto]">
                <input value={p.emoji} onChange={(e) => setPhrase(i, { emoji: e.target.value })} aria-label="Подсказка-эмодзи" placeholder="🐶" className={cn(field, "h-12 text-center text-[22px]")} />
                <input dir="rtl" value={p.he} onChange={(e) => setPhrase(i, { he: e.target.value })} placeholder="Фраза на иврите" className={cn(field, "h-12 font-hebrew text-lg")} />
                <button type="button" onClick={() => setPhrases((l) => l.filter((_, j) => j !== i))} aria-label="Удалить фразу"
                  className="ds-press inline-flex h-12 w-9 items-center justify-center rounded-full text-ink-2 hover:text-rose-700 sm:order-last">
                  <X className="h-4 w-4" />
                </button>
                <input value={p.translit} onChange={(e) => setPhrase(i, { translit: e.target.value })} placeholder="Чтение: зе ке́лев" className={cn(field, "col-span-2 h-12 sm:col-span-1")} />
                <input value={p.ru} onChange={(e) => setPhrase(i, { ru: e.target.value })} placeholder="Перевод" className={cn(field, "h-12")} />
              </li>
            ))}
          </ol>
          {phrases.length < 10 && (
            <button type="button" onClick={() => setPhrases((l) => [...l, emptyWord()])}
              className="ds-press mt-3 inline-flex h-9 items-center gap-2 rounded-full border border-line px-4 text-sm text-ink hover:bg-neutral-soft">
              <Plus className="h-4 w-4" /> Фраза
            </button>
          )}
        </section>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button type="button" onClick={save} disabled={saving || generating}
          className="ds-press inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-sm font-medium text-white hover:bg-ink-hover disabled:opacity-60">
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Сохранить урок
        </button>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 accent-[#171717]" />
          Показывать детям
        </label>
      </div>
    </div>
  )
}
