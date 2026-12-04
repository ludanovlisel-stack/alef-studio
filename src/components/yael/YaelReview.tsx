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
      <h1 className="mt-3 text-[28px] font-normal tracking-[-0.03em] text-ink">{title}</h1>
      <p className="text-sm text-ink-2">{new Date(createdAt).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</p>

      <section className="mt-5 grid gap-3 sm:grid-cols-[200px_1fr]">
        <div className="rounded-[20px] bg-ink p-5 text-white">
          <p className="text-sm text-white/70">Примерный балл</p>
          <p className="text-[44px] font-semibold leading-none">≈{estimate}</p>
          <p className="mt-2 text-xs text-white/70">по шкале 50–150, только по вопросам; официальный балл считает NITE с учётом сочинения</p>
        </div>
        <ul className="grid gap-2">
          {score.sections.map((s, i) => (
            <li key={i} className="rounded-[16px] bg-neutral-soft/60 px-4 py-3">
              <div className="flex justify-between text-sm"><span className="text-ink">Раздел {i + 1}</span><span className="font-semibold text-ink">{s.correct} / {s.total}</span></div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${s.total ? (s.correct / s.total) * 100 : 0}%` }} /></div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6 rounded-[20px] border border-line p-5">
        <h2 className="text-[18px] font-medium text-ink">Сочинение</h2>
        <p className="mt-1 font-hebrew text-[17px] text-ink-2" dir="rtl">{content.essay.topic}</p>
        {essayText
          ? <p className="mt-3 whitespace-pre-wrap rounded-[14px] bg-neutral-soft/50 px-4 py-3 font-hebrew text-[18px] leading-relaxed text-ink" dir="rtl">{essayText}</p>
          : <p className="mt-3 text-sm text-ink-2">Сочинение не написано.</p>}
        {essayText && (reviewed
          ? <div className="mt-3 rounded-[14px] bg-emerald-50 px-4 py-3">
              <p className="text-sm font-semibold text-emerald-800">Оценка преподавателя: {essayScore} / 10</p>
              {essayFeedback && <p className="mt-1 whitespace-pre-wrap text-sm text-emerald-900">{essayFeedback}</p>}
            </div>
          : <p className="mt-3 text-sm text-ink-2">Преподаватель проверит сочинение и оставит комментарий.</p>)}
      </section>

      {content.sections.map((sec, si) => (
        <section key={si} className="mt-6">
          <h2 className="text-[18px] font-medium text-ink">Раздел {si + 1} — разбор</h2>
          <ol className="mt-3 space-y-3">
            {sec.questions.map((q, qi) => {
              const chosen = answers[q.id]
              const ok = chosen === q.answer
              const newPassage = q.passage !== null && (qi === 0 || sec.questions[qi - 1].passage !== q.passage)
              return (
                <li key={q.id}>
                  {newPassage && (
                    <details className="mb-3 rounded-[16px] bg-neutral-soft/50 px-4 py-3">
                      <summary className="cursor-pointer text-sm font-medium text-ink">Текст {(q.passage ?? 0) + 1} — показать</summary>
                      <YaelPassage text={sec.passages[q.passage!]} className="mt-2 text-[17px] leading-[1.9]" />
                    </details>
                  )}
                  <div className={cn("rounded-[16px] border-2 px-4 py-3", ok ? "border-emerald-200" : "border-rose-200")}>
                    <p className="text-xs text-ink-2">
                      {qi + 1}. {TYPE_LABEL[q.type].ru} · {ok ? "верно" : chosen === undefined ? "без ответа" : "ошибка"}
                    </p>
                    <p className="mt-1 font-hebrew text-[18px] leading-relaxed text-ink" dir="rtl">{q.stem.split(BLANK).join(" ____ ")}</p>
                    <ul className="mt-2 space-y-1" dir="rtl">
                      {q.options.map((o, k) => (
                        <li key={k} className={cn("rounded-[10px] px-3 py-1.5 font-hebrew text-[16px]",
                          k === q.answer ? "bg-emerald-100 text-emerald-900" : k === chosen ? "bg-rose-100 text-rose-900 line-through" : "text-ink-2")}>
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
