export const dynamic = "force-dynamic"

import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { cn, getLevelLabel, HEBREW_LEVELS } from "@/lib/utils"
import { buildPracticeSession, newSessionId, PRACTICE_META } from "@/lib/practice"
import { getPracticeData } from "@/server/services/practice"
import { listReadingTexts } from "@/server/services/reading"
import { PracticeSession } from "@/components/student/PracticeSession"
import { EmptyState } from "@/components/ds"
import { nikud } from "@/components/ui/nikud-text"
import { BookOpen } from "lucide-react"

export const metadata = { title: "Чтение · Практика" }

export default async function ReadingPage({ searchParams }: { searchParams: Promise<{ level?: string; drill?: string }> }) {
  const session = await auth()
  if (!session?.user) redirect("/login")
  const { level: levelParam, drill } = await searchParams

  // Quick drill: phrases and unvowelled words, as before
  if (drill) {
    const data = await getPracticeData(session.user.id)
    if (!data) redirect("/student/setup")
    const tasks = buildPracticeSession("reading", data.words, data.exercises, data.own.reading, data.auto.reading)
    return <PracticeSession key={newSessionId()} section="reading" tasks={tasks} />
  }

  const [profile, texts] = await Promise.all([
    db.studentProfile.findUnique({ where: { userId: session.user.id }, select: { currentLevel: true } }),
    listReadingTexts({ activeOnly: true }),
  ])
  const levels = HEBREW_LEVELS.filter((l) => texts.some((t) => t.level === l))
  const own = profile?.currentLevel ?? "ZERO"
  const selected = levelParam === "all" ? "all"
    : levelParam && levels.includes(levelParam as never) ? levelParam
    : levels.includes(own as never) ? own : "all"
  const shown = selected === "all" ? texts : texts.filter((t) => t.level === selected)
  const meta = PRACTICE_META.reading

  return (
    <div className="mx-auto max-w-4xl px-5 py-6 sm:px-8 sm:py-8">
      <div className="flex items-center justify-between gap-3">
        <Link href="/student/practice" className="ds-press inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-ink hover:bg-neutral-soft">
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" /> Все разделы
        </Link>
        <span className="font-hebrew text-sm text-ink-2" dir="rtl">{meta.he}</span>
      </div>
      <h1 className="mt-5 flex items-center gap-3 text-[28px] font-normal tracking-[-0.035em] text-ink">
        <span aria-hidden="true">{meta.emoji}</span> Чтение
      </h1>
      <p className="mt-1 text-sm text-ink-2">Выберите текст своего уровня. Нажмите на предложение, чтобы увидеть чтение и перевод.</p>

      {levels.length > 1 && (
        <nav className="no-scrollbar mt-5 flex gap-2 overflow-x-auto" aria-label="Уровень текстов">
          {[...levels, "all"].map((l) => (
            <Link
              key={l}
              href={`/student/practice/reading?level=${l}`}
              aria-current={l === selected ? "page" : undefined}
              className={cn(
                "inline-flex h-9 shrink-0 items-center rounded-full border px-4 text-sm font-medium",
                l === selected ? "border-ink bg-ink text-white" : "border-line text-ink hover:bg-neutral-soft",
              )}
            >
              {l === "all" ? "Все уровни" : getLevelLabel(l, "ru")}{l === own ? " · мой" : ""}
            </Link>
          ))}
        </nav>
      )}

      {shown.length === 0 ? (
        <div className="mt-8"><EmptyState icon={BookOpen} title="Текстов пока нет" text="Преподаватель скоро добавит тексты для чтения." /></div>
      ) : (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {shown.map((t) => (
            <Link
              key={t.id}
              href={`/student/practice/reading/${t.id}`}
              className="ds-press group flex flex-col rounded-[22px] border border-amber-200/70 bg-yellow-50 px-5 py-4 transition-shadow hover:shadow-[var(--ds-card-shadow)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-amber-800">{getLevelLabel(t.level, "ru")}</span>
                <span className="text-xs text-amber-800/70">{t.questions.length ? `${t.questions.length} вопр.` : ""}</span>
              </div>
              <p className="mt-2 text-[18px] font-semibold tracking-[-0.02em] text-amber-900">{t.title}</p>
              {t.sentences[0] && (
                <p className="font-hebrew mt-1 truncate text-[17px] text-amber-900/70" dir="rtl">{nikud(t.sentences[0].he)}</p>
              )}
            </Link>
          ))}
        </div>
      )}

      <Link
        href="/student/practice/reading?drill=1"
        className="ds-press mt-6 flex items-center justify-between gap-3 rounded-[22px] border border-line px-5 py-4 hover:bg-neutral-soft"
      >
        <div>
          <p className="text-[16px] font-semibold text-ink">Быстрая тренировка</p>
          <p className="text-sm text-ink-2">{meta.hint}</p>
        </div>
        <span className="text-2xl" aria-hidden="true">⚡</span>
      </Link>
    </div>
  )
}
