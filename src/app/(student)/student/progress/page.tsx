export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { getLevelLabel, HEBREW_LEVELS } from "@/lib/utils"
import { BookOpen, ClipboardList, CheckCircle2, TrendingUp, Award } from "lucide-react"

export const metadata = { title: "Мой прогресс" }

const LEVEL_COLORS: Record<string, string> = {
  ZERO: "bg-gray-200",
  ALEF: "bg-blue-400",
  ALEF_PLUS: "bg-indigo-400",
  BET: "bg-violet-400",
  GIMEL: "bg-purple-500",
  DALET: "bg-fuchsia-500",
  HE: "bg-pink-500",
  YAEL: "bg-rose-500",
}

export default async function StudentProgressPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")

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

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Мой прогресс</h1>
        <p className="text-sm text-muted-foreground mt-1">Статистика обучения</p>
      </div>

      {/* Current level */}
      <div className="bg-card border rounded-xl p-5">
        <div className="flex items-center gap-3 mb-4">
          <Award className="w-5 h-5 text-primary" />
          <h2 className="font-semibold text-foreground">Текущий уровень</h2>
        </div>
        <div className="flex items-center gap-3 mb-3">
          <span className="text-2xl font-bold text-primary">{getLevelLabel(student.currentLevel)}</span>
          {latestDiag?.finalLevel && (
            <span className="text-xs text-muted-foreground">
              (диагностика: {getLevelLabel(latestDiag.finalLevel)})
            </span>
          )}
        </div>
        {/* Level scale */}
        <div className="flex gap-1">
          {HEBREW_LEVELS.map((level, idx) => (
            <div
              key={level}
              title={getLevelLabel(level)}
              className={`h-2 flex-1 rounded-full transition-all ${
                idx <= currentLevelIdx ? (LEVEL_COLORS[level] ?? "bg-primary") : "bg-muted"
              }`}
            />
          ))}
        </div>
        <div className="flex justify-between text-xs text-muted-foreground mt-1">
          <span>Ноль</span>
          <span>YAEL</span>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-card border rounded-xl p-4 text-center">
          <BookOpen className="w-5 h-5 mx-auto mb-2 text-blue-500" />
          <p className="text-2xl font-bold">{completedLessons.length}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            уроков завершено из {totalLessons}
          </p>
          {totalLessons > 0 && (
            <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-400 rounded-full"
                style={{ width: `${Math.round((completedLessons.length / totalLessons) * 100)}%` }}
              />
            </div>
          )}
        </div>

        <div className="bg-card border rounded-xl p-4 text-center">
          <ClipboardList className="w-5 h-5 mx-auto mb-2 text-green-500" />
          <p className="text-2xl font-bold">{completedHomeworks.length}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            заданий проверено из {totalHomeworks}
          </p>
          {avgScore !== null && (
            <p className="text-xs text-primary font-medium mt-1">средний балл {avgScore}/100</p>
          )}
        </div>
      </div>

      {/* Diagnostic breakdown */}
      {latestDiag && latestDiag.attempts.length > 0 && (
        <div className="bg-card border rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-4 h-4 text-primary" />
            <h2 className="font-semibold text-foreground">Результаты диагностики</h2>
          </div>
          <div className="space-y-2">
            {latestDiag.attempts.map((attempt) => {
              const pct = attempt.total > 0 ? Math.round((attempt.score / attempt.total) * 100) : 0
              return (
                <div key={attempt.id} className="flex items-center gap-3">
                  <span className="text-sm w-24 shrink-0">{getLevelLabel(attempt.level)}</span>
                  <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${attempt.passed ? "bg-green-500" : "bg-red-400"}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-xs text-muted-foreground tabular-nums w-12 text-right">
                    {attempt.score}/{attempt.total}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Recent completed lessons */}
      {completedLessons.length > 0 && (
        <div className="bg-card border rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <CheckCircle2 className="w-4 h-4 text-green-500" />
            <h2 className="font-semibold text-foreground">Пройденные уроки</h2>
          </div>
          <div className="space-y-2">
            {completedLessons.slice(0, 10).map((a) => (
              <div key={a.id} className="flex items-center gap-3 text-sm">
                <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                <span className="flex-1 text-foreground">{a.lesson.titleRu}</span>
                {a.completedAt && (
                  <span className="text-xs text-muted-foreground shrink-0">
                    {new Date(a.completedAt).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {completedLessons.length === 0 && totalHomeworks === 0 && !latestDiag && (
        <div className="text-center py-16">
          <TrendingUp className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-30" />
          <p className="text-muted-foreground">Пока нет данных о прогрессе</p>
          <p className="text-sm text-muted-foreground mt-1">Начните с диагностики или первого урока</p>
        </div>
      )}
    </div>
  )
}
