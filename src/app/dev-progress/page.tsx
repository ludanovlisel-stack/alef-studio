export const dynamic = "force-dynamic"

import { AppShell } from "@/components/layout/AppShell"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { cn, getLevelLabel, HEBREW_LEVELS } from "@/lib/utils"
import { BookOpen, ClipboardList, CheckCircle2, TrendingUp, Award } from "lucide-react"
import { Bar, Laurel } from "@/components/dashboard/StudentHome"


export default async function StudentProgressPage() {
  const demo = await db.studentProfile.findFirst({ where: { isKid: false, archivedAt: null, lessonAssignments: { some: { status: "COMPLETED" } } }, orderBy: [{ teacher: { isDemo: "desc" } }], select: { userId: true } })
  const session = { user: { id: demo!.userId, role: "STUDENT" } }

  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
    include: {
      lessonAssignments: {
        include: { lesson: { select: { titleRu: true, level: true } } },
        orderBy: { completedAt: "desc" },
      },
      homeworks: {
        select: { status: true, score: true, reviewedAt: true },
      },
      diagnostics: {
        where: { status: "COMPLETED" },
        orderBy: { completedAt: "desc" },
        take: 1,
        include: {
          attempts: {
            where: { completedAt: { not: null } },
            orderBy: { createdAt: "asc" },
          },
        },
      },
    },
  })

  if (!student) redirect("/login")

  const completedLessons = student.lessonAssignments.filter((a) => a.status === "COMPLETED")
  const totalLessons = student.lessonAssignments.length
  const completedHomeworks = student.homeworks.filter((h) => h.status === "REVIEWED")
  const totalHomeworks = student.homeworks.length
  const avgScore =
    completedHomeworks.filter((h) => h.score !== null).length > 0
      ? Math.round(
          completedHomeworks.filter((h) => h.score !== null).reduce((s, h) => s + (h.score ?? 0), 0) /
          completedHomeworks.filter((h) => h.score !== null).length
        )
      : null

  const latestDiag = student.diagnostics[0]
  const currentLevelIdx = HEBREW_LEVELS.indexOf(student.currentLevel as typeof HEBREW_LEVELS[number])

  const lessonPct = totalLessons > 0 ? Math.round((completedLessons.length / totalLessons) * 100) : 0
  const day = (d: Date) => new Date(d).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })

  return (<AppShell role="student" displayName="Демо">
    <div className="mx-auto max-w-4xl space-y-5 px-5 py-6 sm:px-8 sm:py-8">
      <header className="flex items-center gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[rgba(246,230,204,0.25)] bg-[rgba(4,31,36,0.45)]">
          <TrendingUp className="h-7 w-7 text-lx-sand drop-shadow-[0_0_8px_rgba(223,189,145,0.4)]" strokeWidth={1.4} />
        </span>
        <div className="min-w-0">
          <h1 className="text-[36px] leading-tight text-lx-text sm:text-[42px]">Мой прогресс</h1>
          <p className="mt-1.5 text-sm text-lx-muted">Статистика обучения</p>
        </div>
      </header>

      {/* Current level */}
      <section className="lx-glass lx-rim grid gap-5 p-5 sm:grid-cols-[180px_minmax(0,1fr)] sm:items-center sm:p-6">
        <div className="flex flex-col items-center">
          <span className="relative flex h-[120px] w-[160px] items-center justify-center">
            <Laurel className="absolute inset-0 h-full w-full text-lx-sand" />
            <span className="relative font-display text-[40px] font-semibold leading-none text-lx-text">{getLevelLabel(student.currentLevel)}</span>
          </span>
        </div>
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-display text-[24px] text-lx-text">
            <Award className="h-5 w-5 text-lx-sand" strokeWidth={1.5} /> Текущий уровень
          </p>
          {latestDiag?.finalLevel && (
            <p className="mt-0.5 text-sm text-lx-muted">Диагностика: {getLevelLabel(latestDiag.finalLevel)}</p>
          )}
          {/* Level scale */}
          <ol className="mt-4 flex items-center" aria-label="Шкала уровней">
            {HEBREW_LEVELS.map((level, idx) => (
              <li key={level} className="flex flex-1 items-center last:flex-none" title={getLevelLabel(level)}>
                <span
                  aria-current={idx === currentLevelIdx ? "step" : undefined}
                  className={cn(
                    "h-3.5 w-3.5 shrink-0 rounded-full border",
                    idx < currentLevelIdx && "border-[rgba(223,189,145,0.8)] bg-lx-sand",
                    idx === currentLevelIdx && "h-5 w-5 border-[#fff1d4] bg-[radial-gradient(circle,#fff1d4,#dfbd91)] shadow-[0_0_14px_rgba(246,220,170,0.7)]",
                    idx > currentLevelIdx && "border-[rgba(246,230,204,0.3)] bg-[rgba(4,31,36,0.6)]",
                  )}
                />
                {idx < HEBREW_LEVELS.length - 1 && (
                  <span className={cn("mx-1 h-[2px] flex-1 rounded-full", idx < currentLevelIdx ? "bg-lx-sand/80" : "bg-[rgba(246,230,204,0.15)]")} />
                )}
              </li>
            ))}
          </ol>
          <div className="mt-1.5 flex justify-between text-xs text-lx-muted">
            <span>Ноль</span>
            <span>Хей</span>
          </div>
        </div>
      </section>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="lx-glass lx-rim p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[rgba(246,230,204,0.25)] bg-[rgba(4,31,36,0.5)]">
              <BookOpen className="h-5 w-5 text-lx-sand" strokeWidth={1.5} />
            </span>
            <p className="font-display text-[40px] leading-none text-lx-text">{completedLessons.length}</p>
          </div>
          <p className="mt-2 text-sm text-lx-muted">уроков завершено из {totalLessons}</p>
          {totalLessons > 0 && <Bar value={lessonPct} label="Пройдено уроков" className="mt-3" />}
        </div>

        <div className="lx-glass lx-rim p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[rgba(246,230,204,0.25)] bg-[rgba(4,31,36,0.5)]">
              <ClipboardList className="h-5 w-5 text-lx-glow" strokeWidth={1.5} />
            </span>
            <p className="font-display text-[40px] leading-none text-lx-text">{completedHomeworks.length}</p>
          </div>
          <p className="mt-2 text-sm text-lx-muted">заданий проверено из {totalHomeworks}</p>
          {avgScore !== null && (
            <p className="mt-2 text-sm font-semibold text-lx-sand">средний балл {avgScore}/100</p>
          )}
        </div>
      </div>

      {/* Diagnostic breakdown */}
      {latestDiag && latestDiag.attempts.length > 0 && (
        <section className="lx-glass lx-rim p-5 sm:p-6">
          <p className="mb-4 flex items-center gap-2 font-display text-[24px] text-lx-text">
            <TrendingUp className="h-5 w-5 text-lx-sand" strokeWidth={1.5} /> Результаты диагностики
          </p>
          <div className="space-y-2.5">
            {latestDiag.attempts.map((attempt) => {
              const pct = attempt.total > 0 ? Math.round((attempt.score / attempt.total) * 100) : 0
              return (
                <div key={attempt.id} className="flex items-center gap-3">
                  <span className="w-24 shrink-0 text-sm text-lx-cream">{getLevelLabel(attempt.level)}</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[rgba(4,31,36,0.6)] shadow-[inset_0_0_0_1px_rgba(246,230,204,0.15)]">
                    <div
                      className={cn("h-full rounded-full", attempt.passed ? "bg-lx-glow shadow-[0_0_10px_rgba(131,198,190,0.5)]" : "bg-lx-coral")}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-12 text-right text-xs tabular-nums text-lx-muted">
                    {attempt.score}/{attempt.total}
                  </span>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* Recent completed lessons */}
      {completedLessons.length > 0 && (
        <section className="lx-glass lx-rim p-5 sm:p-6">
          <p className="mb-3 flex items-center gap-2 font-display text-[24px] text-lx-text">
            <CheckCircle2 className="h-5 w-5 text-lx-glow" strokeWidth={1.5} /> Пройденные уроки
          </p>
          <ul className="divide-y divide-[rgba(246,230,204,0.1)]">
            {completedLessons.slice(0, 10).map((a) => (
              <li key={a.id} className="flex items-center gap-3 py-2.5 text-sm">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-lx-glow" />
                <span className="flex-1 text-lx-text">{a.lesson.titleRu}</span>
                {a.completedAt && <span className="shrink-0 text-xs text-lx-muted">{day(a.completedAt)}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {completedLessons.length === 0 && totalHomeworks === 0 && !latestDiag && (
        <div className="lx-glass lx-rim px-6 py-14 text-center">
          <TrendingUp className="mx-auto mb-4 h-12 w-12 text-lx-sand/50" strokeWidth={1.2} />
          <p className="font-display text-[24px] text-lx-text">Пока нет данных о прогрессе</p>
          <p className="mt-1 text-sm text-lx-muted">Начните с диагностики или первого урока</p>
        </div>
      )}
    </div></AppShell>
  )
}
