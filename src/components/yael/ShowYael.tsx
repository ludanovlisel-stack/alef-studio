"use client"

import { useEffect, useMemo, useState } from "react"
import { ArrowLeft, ArrowRight, Check, Clock, Eye, Minus, Pause, Play, Plus, RotateCcw, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { BLANK, TYPE_INSTRUCTION_HE, TYPE_LABEL, type YaelContent, type YaelQuestion, type YaelQuestionType } from "@/lib/yael"
import { YaelPassage } from "@/components/yael/YaelPassage"
import { ABOUT, ESSAY, PARTS, TACTICS, type WordGroup } from "@/components/yael/yael-lesson-content"

export interface ShowYaelTest { id: string; title: string; isActive: boolean; content: YaelContent }

const SIZES = [1, 1.15, 1.3, 1.5, 1.75, 2]
const KEY = "alef-show-size"
const MARKS = ["(1)", "(2)", "(3)", "(4)"]
const TYPES: YaelQuestionType[] = ["completion", "reading", "restatement"]

type Screen = "about" | YaelQuestionType | "essay" | "tactics" | "practice"
/** Practice set: a whole section, or one type of question across the test */
type Mode = { kind: "section"; index: number } | { kind: "type"; type: YaelQuestionType }

const TABS: Array<{ key: Screen; label: string }> = [
  { key: "about", label: "Об экзамене" },
  { key: "completion", label: "השלמת משפטים" },
  { key: "restatement", label: "ניסוח מחדש" },
  { key: "reading", label: "הבנת הנקרא" },
  { key: "essay", label: "חיבור" },
  { key: "tactics", label: "Время и тактика" },
  { key: "practice", label: "Практика по тесту" },
]

/* ---------- Small pieces ---------- */

function Words({ groups }: { groups: WordGroup[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {groups.map((g) => (
        <div key={g.title} className="rounded-[16px] border border-line p-4">
          <p className="text-sm font-semibold text-ink">{g.title}</p>
          <ul className="mt-2 space-y-1.5">
            {g.words.map((w) => (
              <li key={w.he} className="flex items-baseline justify-between gap-3">
                <span className="text-sm text-ink-2">{w.ru}</span>
                <span className="font-hebrew text-[19px] text-ink" dir="rtl">{w.he}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h3 className="text-[18px] font-medium text-ink">{title}</h3>
      <div className="mt-2">{children}</div>
    </section>
  )
}

function Timer() {
  const [left, setLeft] = useState(20 * 60)
  const [running, setRunning] = useState(false)
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setLeft((l) => (l > 0 ? l - 1 : 0)), 1000)
    return () => clearInterval(t)
  }, [running])
  return (
    <div className="flex items-center gap-1.5">
      <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold tabular-nums",
        left <= 120 ? "bg-rose-100 text-rose-700" : "bg-neutral-soft text-ink")}>
        <Clock className="h-4 w-4" /> {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
      </span>
      <button type="button" onClick={() => setRunning(!running)} aria-label={running ? "Пауза" : "Запустить таймер"}
        className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-ink hover:border-ink-3">
        {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
      </button>
      <button type="button" onClick={() => { setRunning(false); setLeft(20 * 60) }} aria-label="Сбросить таймер"
        className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-ink hover:border-ink-3">
        <RotateCcw className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

/* ---------- Explanations ---------- */

function About() {
  return (
    <div>
      <h2 className="text-[28px] font-normal tracking-[-0.03em] text-ink">Экзамен YAEL / YAELNET</h2>
      <p className="mt-1 text-ink-2">
        <span className="font-hebrew" dir="rtl">בחינת ידע בעברית</span> — экзамен по ивриту для поступления в вузы Израиля. YAEL — на бумаге, YAELNET — на компьютере; формат одинаковый.
      </p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {ABOUT.facts.map((f) => (
          <div key={f.big} className="rounded-[18px] bg-neutral-soft/60 p-4">
            <p className="text-[28px] font-semibold leading-none text-ink">{f.big}</p>
            <p className="mt-2 text-sm text-ink-2">{f.text}</p>
          </div>
        ))}
      </div>
      <Block title="Как устроен раздел">
        <ol className="grid gap-2 sm:grid-cols-5">
          {[["completion", "≈ 5"], ["reading", "4–5"], ["restatement", "≈ 5"], ["reading", "4"], ["restatement", "≈ 4"]].map(([t, n], i) => (
            <li key={i} className="rounded-[14px] border border-line px-3 py-2 text-center">
              <p className="font-hebrew text-[17px] text-ink" dir="rtl">{TYPE_LABEL[t as YaelQuestionType].he}</p>
              <p className="text-xs text-ink-2">{t === "reading" ? `текст ${i === 1 ? 1 : 2} · ` : ""}{n} вопр.</p>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-sm text-ink-2">Пример порядка из официального пробного теста; блоки могут немного меняться, всего всегда 22 вопроса.</p>
      </Block>
      <Block title="Главное">
        <ul className="space-y-2">
          {ABOUT.points.map((p) => <li key={p} className="flex gap-2 text-[16px] text-ink"><Check className="mt-1 h-4 w-4 shrink-0 text-emerald-600" />{p}</li>)}
        </ul>
      </Block>
    </div>
  )
}

function Part({ type, onPractice, canPractice }: { type: YaelQuestionType; onPractice: () => void; canPractice: boolean }) {
  const p = PARTS[type]
  return (
    <div>
      <h2 className="text-[28px] font-normal tracking-[-0.03em] text-ink">
        <span className="font-hebrew" dir="rtl">{TYPE_LABEL[type].he}</span> · {TYPE_LABEL[type].ru}
      </h2>
      <p className="mt-2 rounded-[14px] bg-neutral-soft/60 px-4 py-3 font-hebrew text-[17px] leading-relaxed text-ink" dir="rtl">{TYPE_INSTRUCTION_HE[type]}</p>
      <Block title="Что проверяют">
        <ul className="list-disc space-y-1 ps-5 text-[16px] text-ink">{p.checks.map((c) => <li key={c}>{c}</li>)}</ul>
      </Block>
      <Block title="Как решать">
        <ol className="space-y-2">
          {p.steps.map((s, i) => (
            <li key={s} className="flex gap-3 text-[16px] text-ink">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-semibold text-white">{i + 1}</span>
              <span className="pt-0.5">{s}</span>
            </li>
          ))}
        </ol>
      </Block>
      {p.traps && (
        <Block title="Ловушки">
          <ul className="space-y-1.5">{p.traps.map((t) => <li key={t} className="rounded-[12px] bg-amber-50 px-3 py-2 text-[15px] text-amber-950">{t}</li>)}</ul>
        </Block>
      )}
      {p.groups && <Block title="Полезные слова"><Words groups={p.groups} /></Block>}
      {canPractice && (
        <button type="button" onClick={onPractice}
          className="ds-press mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-sm font-medium text-white hover:bg-ink-hover">
          Потренироваться: вопросы «{TYPE_LABEL[type].he}» из теста <ArrowRight className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}

function Essay({ topic }: { topic: string }) {
  const [text, setText] = useState("")
  const words = text.trim() ? text.trim().split(/\s+/).length : 0
  return (
    <div>
      <h2 className="text-[28px] font-normal tracking-[-0.03em] text-ink"><span className="font-hebrew" dir="rtl">חיבור</span> · Сочинение</h2>
      <p className="mt-1 text-ink-2">15 минут, 12–15 строк (примерно 100–130 слов). Тема — вопрос, на который нужно высказать мнение и обосновать его.</p>
      <Block title="Что оценивают (два проверяющих)">
        <div className="grid gap-2 sm:grid-cols-2">
          {ESSAY.criteria.map((c) => (
            <div key={c.he} className="rounded-[14px] border border-line px-4 py-3">
              <p className="font-hebrew text-[19px] text-ink" dir="rtl">{c.he}</p>
              <p className="text-sm text-ink-2">{c.ru}</p>
            </div>
          ))}
        </div>
      </Block>
      <Block title="План на 15 минут">
        <ol className="grid gap-2 sm:grid-cols-3">
          {ESSAY.plan.map((p) => <li key={p.time} className="rounded-[14px] bg-neutral-soft/60 px-4 py-3"><p className="text-[20px] font-semibold text-ink">{p.time}</p><p className="text-sm text-ink-2">{p.text}</p></li>)}
        </ol>
      </Block>
      <Block title="Скелет сочинения">
        <ul className="space-y-1.5">
          {ESSAY.skeleton.map((s) => (
            <li key={s.part} className="flex items-baseline justify-between gap-4 rounded-[12px] border border-line px-4 py-2">
              <span className="text-sm text-ink-2">{s.part}</span>
              <span className="font-hebrew text-[18px] text-ink" dir="rtl">{s.he}</span>
            </li>
          ))}
        </ul>
      </Block>
      <Block title="Связки"><Words groups={[{ title: "Для мнения и доводов", words: ESSAY.phrases }]} /></Block>
      <Block title="Важно">
        <ul className="space-y-1.5">{ESSAY.warnings.map((w) => <li key={w} className="rounded-[12px] bg-amber-50 px-3 py-2 text-[15px] text-amber-950">{w}</li>)}</ul>
      </Block>
      <Block title="Пишем вместе">
        {topic && <p className="rounded-[14px] bg-neutral-soft/60 px-4 py-3 font-hebrew text-[20px] text-ink" dir="rtl">{topic}</p>}
        <textarea dir="rtl" lang="he" value={text} onChange={(e) => setText(e.target.value)} rows={10} placeholder="כתבו כאן…"
          className="mt-3 w-full rounded-[16px] border border-line bg-surface px-4 py-3 font-hebrew text-[19px] leading-relaxed text-ink outline-none focus:border-ink-3" />
        <div className="mt-1 flex items-center justify-between text-sm">
          <span className={words >= 100 ? "text-emerald-700" : "text-ink-2"}>{words} слов{words < 100 ? " — нужно примерно 100–130" : ""}</span>
          <Timer />
        </div>
        <p className="mt-1 text-xs text-ink-3">Ничего не сохраняется: это черновик для урока.</p>
      </Block>
    </div>
  )
}

function Tactics() {
  return (
    <div>
      <h2 className="text-[28px] font-normal tracking-[-0.03em] text-ink">Время и тактика</h2>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {TACTICS.map((t) => (
          <div key={t.big} className="rounded-[18px] bg-neutral-soft/60 p-4">
            <p className="text-[24px] font-semibold leading-none text-ink">{t.big}</p>
            <p className="mt-2 text-[15px] text-ink-2">{t.text}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------- Practice with a test ---------- */

type Item = { q: YaelQuestion; passage: string | null; section: number }

function Practice({ test, mode, setMode }: { test: ShowYaelTest; mode: Mode; setMode: (m: Mode) => void }) {
  const items = useMemo<Item[]>(() => {
    const secs = test.content.sections.map((sec, si) => sec.questions.map((q) => ({ q, passage: q.passage !== null ? sec.passages[q.passage] ?? null : null, section: si })))
    return mode.kind === "section" ? secs[mode.index] ?? [] : secs.flat().filter((x) => x.q.type === mode.type)
  }, [test, mode])
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<Record<string, number>>({})
  const [shown, setShown] = useState<Record<string, boolean>>({})

  useEffect(() => {
    // A new set starts from its first question with nothing answered
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setI(0); setPicked({}); setShown({})
  }, [test.id, mode])

  const item = items[i]
  const done = Object.keys(picked).length
  const right = items.filter((x) => picked[x.q.id] === x.q.answer).length
  const modeKey = mode.kind === "section" ? `s${mode.index}` : `t-${mode.type}`

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <select value={modeKey} aria-label="Что разбираем"
          onChange={(e) => {
            const v = e.target.value
            setMode(v.startsWith("s") ? { kind: "section", index: Number(v.slice(1)) } : { kind: "type", type: v.slice(2) as YaelQuestionType })
          }}
          className="h-10 rounded-full border border-line bg-surface px-4 text-sm text-ink">
          {test.content.sections.map((sec, si) => <option key={si} value={`s${si}`}>Раздел {si + 1} целиком ({sec.questions.length} вопр.)</option>)}
          {TYPES.map((t) => <option key={t} value={`t-${t}`}>Только {TYPE_LABEL[t].he} — {TYPE_LABEL[t].ru}</option>)}
        </select>
        <span className="text-sm text-ink-2">Отвечено {done} из {items.length} · верно {right}</span>
        <div className="ms-auto"><Timer /></div>
      </div>

      {!item ? <p className="mt-8 text-center text-ink-2">В этом тесте нет таких вопросов.</p> : (() => {
        const q = item.q
        const prev = items[i - 1]
        const newBlock = !prev || prev.q.type !== q.type || prev.q.passage !== q.passage || prev.section !== item.section
        const choice = picked[q.id]
        const reveal = choice !== undefined || shown[q.id]
        const parts = q.type === "completion" ? q.stem.split(BLANK) : null
        return (
          <>
            <nav className="mt-4 flex flex-wrap gap-1.5" aria-label="Вопросы">
              {items.map((x, k) => (
                <button key={x.q.id} type="button" onClick={() => setI(k)} aria-current={k === i ? "step" : undefined}
                  className={cn("h-8 min-w-8 rounded-full px-2 text-xs font-semibold tabular-nums",
                    k === i ? "bg-ink text-white"
                      : picked[x.q.id] === undefined ? "bg-neutral-soft text-ink-2 hover:bg-line"
                        : picked[x.q.id] === x.q.answer ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800")}>
                  {k + 1}
                </button>
              ))}
            </nav>

            <p className="mt-4 text-sm font-medium text-ink-2">
              {mode.kind === "type" && `Раздел ${item.section + 1} · `}<span className="font-hebrew" dir="rtl">{TYPE_LABEL[q.type].he}</span> · {TYPE_LABEL[q.type].ru}
            </p>
            {newBlock && <p className="mt-1 font-hebrew text-[16px] text-ink-2" dir="rtl">{TYPE_INSTRUCTION_HE[q.type]}</p>}

            <div className={cn("mt-3 grid gap-4", item.passage && "lg:grid-cols-[1fr_1.25fr]")}>
              {item.passage && (
                <article className="max-h-[70vh] overflow-y-auto rounded-[18px] bg-neutral-soft/50 px-4 py-4 lg:order-2">
                  <YaelPassage text={item.passage} className="text-[18px] leading-[1.9]" />
                </article>
              )}
              <div>
                <p className="font-hebrew text-[22px] leading-relaxed text-ink" dir="rtl">
                  <span className="me-2 text-ink-3">{i + 1}.</span>
                  {parts ? <>{parts[0]}<span className="mx-1 inline-block min-w-[70px] border-b-2 border-ink-3">&nbsp;</span>{parts.slice(1).join(BLANK)}</> : q.stem}
                </p>
                <ol className="mt-4 space-y-2" dir="rtl">
                  {q.options.map((o, k) => {
                    const ok = k === q.answer
                    return (
                      <li key={k}>
                        <button type="button" disabled={reveal}
                          onClick={() => setPicked((p) => ({ ...p, [q.id]: k }))}
                          className={cn("flex w-full items-start gap-3 rounded-[14px] border-2 px-4 py-3 text-start",
                            !reveal && "border-line bg-surface text-ink hover:border-ink-3",
                            reveal && ok && "border-emerald-500 bg-emerald-50 text-emerald-950",
                            reveal && !ok && k === choice && "border-rose-400 bg-rose-50 text-rose-950",
                            reveal && !ok && k !== choice && "border-line text-ink-3")}>
                          <span className="shrink-0 font-semibold">{MARKS[k]}</span>
                          <span className="flex-1 font-hebrew text-[19px] leading-snug">{o}</span>
                          {reveal && ok && <Check className="h-5 w-5 shrink-0 text-emerald-600" />}
                          {reveal && !ok && k === choice && <X className="h-5 w-5 shrink-0 text-rose-600" />}
                        </button>
                      </li>
                    )
                  })}
                </ol>
                {reveal && q.explanation && <p className="mt-3 rounded-[14px] bg-neutral-soft/60 px-4 py-3 text-[16px] text-ink">{q.explanation}</p>}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <button type="button" disabled={i === 0} onClick={() => setI(i - 1)}
                    className="inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-ink disabled:opacity-40">
                    <ArrowLeft className="h-4 w-4" /> Назад
                  </button>
                  {!reveal && (
                    <button type="button" onClick={() => setShown((s) => ({ ...s, [q.id]: true }))}
                      className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium text-ink-2 hover:bg-neutral-soft">
                      <Eye className="h-4 w-4" /> Показать ответ
                    </button>
                  )}
                  {i < items.length - 1 ? (
                    <button type="button" onClick={() => setI(i + 1)}
                      className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-white hover:bg-ink-hover">
                      Дальше <ArrowRight className="h-4 w-4" />
                    </button>
                  ) : (
                    <span className="text-sm font-medium text-ink">Итог: {right} из {items.length}</span>
                  )}
                </div>
              </div>
            </div>
          </>
        )
      })()}
    </div>
  )
}

/* ---------- The lesson ---------- */

/**
 * The YAEL preparation lesson for a shared screen in Google Meet: explanations of every part of the exam,
 * then going through a practice test with the student, answer by answer. Nothing is saved.
 */
export function ShowYael({ tests, initialTestId }: { tests: ShowYaelTest[]; initialTestId: string | null }) {
  const [size, setSize] = useState(2)
  const [screen, setScreen] = useState<Screen>(initialTestId ? "practice" : "about")
  const [testId, setTestId] = useState(initialTestId ?? tests[0]?.id ?? "")
  const [mode, setMode] = useState<Mode>({ kind: "section", index: 0 })

  useEffect(() => {
    const raw = window.localStorage.getItem(KEY)
    const saved = raw === null ? NaN : Number(raw)
    // Reading the saved size once on open; the page renders with the default first
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (Number.isInteger(saved) && saved >= 0 && saved < SIZES.length) setSize(saved)
  }, [])

  function changeSize(next: number) {
    const v = Math.max(0, Math.min(SIZES.length - 1, next))
    setSize(v)
    window.localStorage.setItem(KEY, String(v))
  }

  function go(next: Screen) {
    setScreen(next)
    window.scrollTo({ top: 0 })
  }

  const test = tests.find((t) => t.id === testId) ?? tests[0]
  const button = "flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink hover:border-ink-3 disabled:opacity-40"

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-10 border-b border-line bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-2">
          <nav className="flex flex-1 flex-wrap gap-1" aria-label="Части урока">
            {TABS.map((t) => (
              <button key={t.key} type="button" onClick={() => go(t.key)} aria-current={screen === t.key ? "page" : undefined}
                className={cn("h-9 rounded-full px-3 text-sm font-medium", screen === t.key ? "bg-ink text-white" : "text-ink-2 hover:bg-neutral-soft",
                  /[א-ת]/.test(t.label) && "font-hebrew text-[15px]")}>
                {t.label}
              </button>
            ))}
          </nav>
          <div className="flex items-center gap-1.5">
            <span className="hidden text-xs text-ink-3 lg:inline">Размер текста</span>
            <button type="button" className={button} onClick={() => changeSize(size - 1)} disabled={size === 0} aria-label="Мельче" title="Мельче"><Minus className="h-4 w-4" /></button>
            <button type="button" className={button} onClick={() => changeSize(size + 1)} disabled={size === SIZES.length - 1} aria-label="Крупнее" title="Крупнее"><Plus className="h-4 w-4" /></button>
            <button type="button" className={button} onClick={() => window.close()} aria-label="Закрыть" title="Закрыть вкладку"><X className="h-4 w-4" /></button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-6">
        <div style={{ zoom: SIZES[size] }}>
          {(screen === "practice" || screen === "essay") && tests.length > 1 && (
            <label className="mb-4 flex flex-wrap items-center gap-2 text-sm text-ink-2">
              Тест:
              <select value={test?.id} onChange={(e) => setTestId(e.target.value)} className="h-9 rounded-full border border-line bg-surface px-3 text-sm text-ink">
                {tests.map((t) => <option key={t.id} value={t.id}>{t.title}{t.isActive ? "" : " (скрыт от учеников)"}</option>)}
              </select>
            </label>
          )}
          {screen === "about" && <About />}
          {(screen === "completion" || screen === "restatement" || screen === "reading") && (
            <Part type={screen} canPractice={!!test} onPractice={() => { setMode({ kind: "type", type: screen }); go("practice") }} />
          )}
          {screen === "essay" && <Essay key={test?.id} topic={test?.content.essay.topic ?? ""} />}
          {screen === "tactics" && <Tactics />}
          {screen === "practice" && (test
            ? <Practice test={test} mode={mode} setMode={setMode} />
            : <p className="py-10 text-center text-ink-2">Тестов пока нет — создайте тест на странице YAEL.</p>)}
        </div>
      </main>
    </div>
  )
}
