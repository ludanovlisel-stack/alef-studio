import Link from "next/link"
import { ArrowRight, BookOpenText, ClipboardList, Layers, MessagesSquare, Puzzle, Target } from "lucide-react"
import { PRACTICE_META, PRACTICE_SECTIONS, type PracticeSection } from "@/lib/practice"

// One drawn sign per section, in the sand of the theme
export const PRACTICE_ICON: Record<PracticeSection, typeof Layers> = {
  words: Layers, reading: BookOpenText, speaking: MessagesSquare, grammar: Puzzle, test: Target, homework: ClipboardList,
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
    <div className="mx-auto max-w-5xl px-5 py-6 sm:px-8 sm:py-8">
      <h1 className="text-[38px] text-lx-text sm:text-[44px]">Практика</h1>
      <p className="mt-1 text-sm text-lx-muted">Выберите раздел: задания собираются из слов и фраз ваших уроков, каждый раз новые.</p>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {PRACTICE_SECTIONS.map((s) => {
          const meta = PRACTICE_META[s]
          const Icon = PRACTICE_ICON[s]
          return (
            <Link
              key={s}
              href={s === "homework" ? "/student/homework" : `/student/practice/${s}`}
              className="lx-glass lx-rim group relative flex min-h-[150px] flex-col justify-between overflow-hidden p-5 transition-transform duration-200 hover:-translate-y-0.5"
            >
              <span aria-hidden="true" className="pointer-events-none absolute -end-10 -top-10 h-36 w-36 rounded-full bg-[radial-gradient(circle,rgba(246,220,170,0.16),transparent_70%)] transition-opacity group-hover:opacity-100" />
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[rgba(246,230,204,0.25)] bg-[rgba(4,31,36,0.45)]">
                  <Icon className="h-6 w-6 text-lx-sand drop-shadow-[0_0_8px_rgba(223,189,145,0.4)]" strokeWidth={1.4} />
                </span>
                <p className="font-hebrew text-end text-[15px] text-lx-cream/80" dir="rtl">{meta.he}</p>
              </div>
              <div className="mt-4 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-display text-[25px] leading-tight text-lx-text">{meta.title}</p>
                  <p className="mt-1 text-sm text-lx-muted">{subtitle(s)}</p>
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[rgba(246,230,204,0.4)] text-lx-cream transition-colors group-hover:bg-[rgba(246,230,204,0.12)]">
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </span>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
