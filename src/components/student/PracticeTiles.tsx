import Link from "next/link"
import { cn } from "@/lib/utils"
import { PRACTICE_META, PRACTICE_SECTIONS, type PracticeSection } from "@/lib/practice"

const TONE: Record<PracticeSection, { card: string; he: string; title: string; sub: string }> = {
  words: { card: "bg-emerald-50 border-emerald-200/70", he: "text-emerald-600", title: "text-emerald-900", sub: "text-emerald-800/70" },
  reading: { card: "bg-yellow-50 border-amber-200/70", he: "text-amber-600", title: "text-amber-800", sub: "text-amber-800/70" },
  speaking: { card: "bg-rose-50 border-rose-200/70", he: "text-rose-600", title: "text-rose-800", sub: "text-rose-800/70" },
  grammar: { card: "bg-slate-50 border-slate-200", he: "text-slate-500", title: "text-slate-700", sub: "text-slate-600/80" },
  test: { card: "bg-sky-50 border-sky-200/70", he: "text-sky-600", title: "text-sky-800", sub: "text-sky-800/70" },
  homework: { card: "bg-orange-50 border-orange-200/70", he: "text-orange-600", title: "text-orange-800", sub: "text-orange-800/70" },
}

function plural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10, m100 = n % 100
  if (m10 === 1 && m100 !== 11) return one
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few
  return many
}

export function PracticeTiles({ wordsCount, homeworkOpen, readingCount = 0 }: { wordsCount: number; homeworkOpen: number; readingCount?: number }) {
  const subtitle = (s: PracticeSection) => {
    if (s === "words") return `${wordsCount} ${plural(wordsCount, "слово", "слова", "слов")}`
    if (s === "reading" && readingCount) return `${readingCount} ${plural(readingCount, "текст", "текста", "текстов")} и тренировка`
    if (s === "homework") {
      return homeworkOpen
        ? `${homeworkOpen} ${plural(homeworkOpen, "задание", "задания", "заданий")}`
        : "Новых заданий нет"
    }
    return PRACTICE_META[s].hint
  }

  return (
    <div className="mx-auto max-w-4xl px-5 py-6 sm:px-8 sm:py-8">
      <h1 className="text-[28px] font-normal tracking-[-0.035em] text-ink">Практика</h1>
      <p className="mt-1 text-sm text-ink-2">Выберите раздел: задания собираются из слов и фраз ваших уроков, каждый раз новые.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {PRACTICE_SECTIONS.map((s) => {
          const meta = PRACTICE_META[s]
          const tone = TONE[s]
          return (
            <Link
              key={s}
              href={s === "homework" ? "/student/homework" : `/student/practice/${s}`}
              className={cn(
                "ds-press group flex min-h-[124px] flex-col justify-between rounded-[22px] border px-6 py-5 transition-shadow hover:shadow-[var(--ds-card-shadow)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30",
                tone.card,
              )}
            >
              <p className={cn("font-hebrew text-end text-sm font-medium", tone.he)} dir="rtl">{meta.he}</p>
              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className={cn("text-[21px] font-semibold leading-tight tracking-[-0.02em]", tone.title)}>{meta.title}</p>
                  <p className={cn("mt-1 text-sm", tone.sub)}>{subtitle(s)}</p>
                </div>
                <span className="text-[34px] leading-none transition-transform group-hover:scale-110" aria-hidden="true">{meta.emoji}</span>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
