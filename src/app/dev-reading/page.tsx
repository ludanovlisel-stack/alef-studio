export const dynamic = "force-dynamic"

import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowLeft, BookOpenText, Zap } from "lucide-react"
import { AppShell } from "@/components/layout/AppShell"
import { db } from "@/server/db"
import { cn, getLevelLabel, HEBREW_LEVELS } from "@/lib/utils"
import { buildPracticeSession, newSessionId, PRACTICE_META } from "@/lib/practice"
import { getPracticeData } from "@/server/services/practice"
import { listReadingTexts } from "@/server/services/reading"
import { PracticeSession } from "@/components/student/PracticeSession"
import { EmptyState } from "@/components/ds"
import { nikud } from "@/components/ui/nikud-text"
import { BookOpen } from "lucide-react"


export default async function ReadingPage({ searchParams }: { searchParams: Promise<{ level?: string; drill?: string }> }) {
  const demo = await db.studentProfile.findFirst({ where: { isKid: false, archivedAt: null }, orderBy: [{ teacher: { isDemo: "desc" } }], select: { userId: true } })
  const session = { user: { id: demo!.userId } }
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

  return (<AppShell role="student" displayName="Демо">
    <div className="mx-auto max-w-4xl px-5 py-6 sm:px-8 sm:py-8">
      <div className="flex items-center justify-between gap-3">
        <Link href="/student/practice" className="lx-btn-ghost inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium">
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" /> Все разделы
        </Link>
        <span className="font-hebrew text-[17px] text-lx-cream/80" dir="rtl">{meta.he}</span>
      </div>
      <header className="mt-5 flex items-center gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[rgba(246,230,204,0.25)] bg-[rgba(4,31,36,0.45)]">
          <BookOpenText className="h-7 w-7 text-lx-sand drop-shadow-[0_0_8px_rgba(223,189,145,0.4)]" strokeWidth={1.4} />
        </span>
        <div className="min-w-0">
          <h1 className="text-[36px] leading-tight text-lx-text sm:text-[42px]">Чтение</h1>
          <p className="mt-1.5 text-sm text-lx-muted">Выберите текст своего уровня. Нажмите на предложение, чтобы увидеть чтение и перевод.</p>
        </div>
      </header>

      {levels.length > 1 && (
        <nav className="no-scrollbar mt-5 flex gap-2 overflow-x-auto" aria-label="Уровень текстов">
          {[...levels, "all"].map((l) => (
            <Link
              key={l}
              href={`/student/practice/reading?level=${l}`}
              aria-current={l === selected ? "page" : undefined}
              className={cn(
                "inline-flex h-9 shrink-0 items-center rounded-full px-4 text-sm font-medium",
                l === selected ? "lx-btn-sand font-semibold" : "lx-btn-ghost",
              )}
            >
              {l === "all" ? "Все уровни" : getLevelLabel(l, "ru")}{l === own ? " · мой" : ""}
            </Link>
          ))}
        </nav>
      )}

      {shown.length === 0 ? (
        <div className="lx-glass lx-rim mt-8 p-6"><EmptyState icon={BookOpen} title="Текстов пока нет" text="Преподаватель скоро добавит тексты для чтения." /></div>
      ) : (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {shown.map((t) => (
            <Link
              key={t.id}
              href={`/student/practice/reading/${t.id}`}
              className="lx-glass lx-rim group flex flex-col px-5 py-4 transition-transform duration-200 hover:-translate-y-0.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full border border-[rgba(246,230,204,0.22)] px-2.5 py-0.5 text-xs font-semibold text-lx-cream">{getLevelLabel(t.level, "ru")}</span>
                <span className="text-xs text-lx-muted">{t.questions.length ? `${t.questions.length} вопр.` : ""}</span>
              </div>
              <p className="font-display mt-2 text-[22px] leading-tight text-lx-text">{t.title}</p>
              {t.sentences[0] && (
                <p className="font-hebrew mt-1.5 truncate text-[18px] text-lx-cream/75" dir="rtl">{nikud(t.sentences[0].he)}</p>
              )}
            </Link>
          ))}
        </div>
      )}

      <Link
        href="/student/practice/reading?drill=1"
        className="lx-glass mt-6 flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:border-[rgba(246,230,204,0.35)]"
      >
        <div>
          <p className="text-[16px] font-semibold text-lx-text">Быстрая тренировка</p>
          <p className="text-sm text-lx-muted">{meta.hint}</p>
        </div>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[rgba(246,230,204,0.3)] bg-[rgba(4,31,36,0.45)]" aria-hidden="true"><Zap className="h-5 w-5 text-lx-sand" strokeWidth={1.6} /></span>
      </Link>
    </div></AppShell>
  )
}
