import { cn } from "@/lib/utils"
import { BLANK, scoreAttempt, TYPE_LABEL, type YaelContent } from "@/lib/yael"
import { YaelPassage } from "@/components/yael/YaelPassage"

interface Props {
  title: string
  content: YaelContent
  answers: Record<string, number>
  estimate: number
  essayText: string | null
  essayScore: number | null
  essayFeedback: string | null
  reviewed: boolean
  createdAt: string
}

const MARKS = ["(1)", "(2)", "(3)", "(4)"]

/** Result of a practice exam: estimate, sections, essay and every question with the right answer */
export function YaelReview({ title, content, answers, estimate, essayText, essayScore, essayFeedback, reviewed, createdAt }: Props) {
  const score = scoreAttempt(content, answers)
  return (
    <div>
      <h1 className="mt-3 text-[38px] leading-tight text-lx-text">{title}</h1>
      <p className="text-sm text-ink-2">{new Date(createdAt).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</p>

      <section className="mt-5 grid gap-3 sm:grid-cols-[200px_1fr]">
        <div className="lx-glass lx-rim p-5">
          <p className="text-sm text-lx-muted">Примерный балл</p>
          <p className="font-display text-[52px] font-semibold leading-none text-lx-sand">≈{estimate}</p>
          <p className="mt-2 text-xs text-lx-muted">по шкале 50–150, только по вопросам; официальный балл считает NITE с учётом сочинения</p>
        </div>
        <ul className="grid gap-2">
          {score.sections.map((s, i) => (
            <li key={i} className="rounded-[16px] border border-[rgba(246,230,204,0.14)] bg-[rgba(4,31,36,0.45)] px-4 py-3">
              <div className="flex justify-between text-sm"><span className="text-ink">Раздел {i + 1}</span><span className="font-semibold text-ink">{s.correct} / {s.total}</span></div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[rgba(4,31,36,0.6)] shadow-[inset_0_0_0_1px_rgba(246,230,204,0.15)]"><div className="h-full rounded-full bg-lx-glow" style={{ width: `${s.total ? (s.correct / s.total) * 100 : 0}%` }} /></div>
            </li>
          ))}
        </ul>
      </section>

      <section className="lx-glass lx-rim mt-6 p-5 sm:p-6">
        <h2 className="text-[24px] font-normal text-lx-text">Сочинение</h2>
        <p className="mt-1 font-hebrew text-[17px] text-ink-2" dir="rtl">{content.essay.topic}</p>
        {essayText
          ? <p className="mt-3 whitespace-pre-wrap rounded-[14px] border border-[rgba(246,230,204,0.14)] bg-[rgba(4,31,36,0.45)] px-4 py-3 font-hebrew text-[18px] leading-relaxed text-ink" dir="rtl">{essayText}</p>
          : <p className="mt-3 text-sm text-ink-2">Сочинение не написано.</p>}
        {essayText && (reviewed
          ? <div className="mt-3 rounded-[14px] border border-[rgba(131,198,190,0.45)] bg-[rgba(40,124,121,0.3)] px-4 py-3">
              <p className="text-sm font-semibold text-lx-text">Оценка преподавателя: {essayScore} / 10</p>
              {essayFeedback && <p className="mt-1 whitespace-pre-wrap text-sm text-lx-cream">{essayFeedback}</p>}
            </div>
          : <p className="mt-3 text-sm text-ink-2">Преподаватель проверит сочинение и оставит комментарий.</p>)}
      </section>

      {content.sections.map((sec, si) => (
        <section key={si} className="mt-6">
          <h2 className="text-[24px] font-normal text-lx-text">Раздел {si + 1} — разбор</h2>
          <ol className="mt-3 space-y-3">
            {sec.questions.map((q, qi) => {
              const chosen = answers[q.id]
              const ok = chosen === q.answer
              const newPassage = q.passage !== null && (qi === 0 || sec.questions[qi - 1].passage !== q.passage)
              return (
                <li key={q.id}>
                  {newPassage && (
                    <details className="mb-3 rounded-[16px] border border-[rgba(246,230,204,0.14)] bg-[rgba(4,31,36,0.45)] px-4 py-3">
                      <summary className="cursor-pointer text-sm font-medium text-ink">Текст {(q.passage ?? 0) + 1} — показать</summary>
                      <YaelPassage text={sec.passages[q.passage!]} className="mt-2 text-[17px] leading-[1.9]" />
                    </details>
                  )}
                  <div className={cn("rounded-[16px] border-2 px-4 py-3", ok ? "border-[rgba(131,198,190,0.45)] bg-[rgba(40,124,121,0.12)]" : "border-[rgba(216,148,137,0.5)] bg-[rgba(216,148,137,0.07)]")}>
                    <p className="text-xs text-ink-2">
                      {qi + 1}. {TYPE_LABEL[q.type].ru} · {ok ? "верно" : chosen === undefined ? "без ответа" : "ошибка"}
                    </p>
                    <p className="mt-1 font-hebrew text-[18px] leading-relaxed text-ink" dir="rtl">{q.stem.split(BLANK).join(" ____ ")}</p>
                    <ul className="mt-2 space-y-1" dir="rtl">
                      {q.options.map((o, k) => (
                        <li key={k} className={cn("rounded-[10px] px-3 py-1.5 font-hebrew text-[16px]",
                          k === q.answer ? "border border-[rgba(131,198,190,0.55)] bg-[rgba(40,124,121,0.35)] text-lx-text" : k === chosen ? "border border-[rgba(216,148,137,0.55)] bg-[rgba(216,148,137,0.14)] text-lx-coral line-through" : "text-ink-2")}>
                          {MARKS[k]} {o}
                        </li>
                      ))}
                    </ul>
                    {q.explanation && <p className="mt-2 text-sm text-ink">{q.explanation}</p>}
                  </div>
                </li>
              )
            })}
          </ol>
        </section>
      ))}
    </div>
  )
}
