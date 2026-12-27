export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { HEBREW_LEVELS, getLevelLabel } from "@/lib/utils"
import { skippedLevels } from "@/lib/diagnostic-path"
import { Badge } from "@/components/ui/badge"
import { ChevronLeft, CheckCircle2, XCircle, Clock, Presentation, TrendingUp } from "lucide-react"
import { KidsTestResults } from "@/components/teacher/KidsTestResults"
import { AdjustLevelForm } from "@/components/teacher/AdjustLevelForm"

interface Props { params: Promise<{ studentId: string }> }

export async function generateMetadata({ params }: Props) {
  // The title runs apart from the page: it names only a student of the teacher who asks,
  // otherwise anyone could read a name by the number in the address (audit 12.12.2026, Н-1)
  const session = await auth()
  const fallback = { title: "Диагностика" }
  if (session?.user?.role !== "TEACHER") return fallback
  const { studentId } = await params
  const student = await db.studentProfile.findFirst({
    where: { id: studentId, teacher: { userId: session.user.id } },
    select: { user: { select: { name: true, email: true } } },
  })
  if (!student) return fallback
  return { title: `Диагностика — ${student.user.name ?? student.user.email ?? "Ученик"}` }
}

export default async function StudentDiagnosticPage({ params }: Props) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) redirect("/login")

  const { studentId } = await params

  const student = await db.studentProfile.findUnique({
    where: { id: studentId, teacherId: teacher.id },
    include: {
      user: { select: { name: true, email: true } },
      diagnostics: {
        orderBy: { createdAt: "desc" },
        include: {
          attempts: {
            orderBy: { createdAt: "asc" },
            include: {
              answers: {
                include: { question: { select: { textRu: true, textHe: true, correctAnswer: true, type: true, section: true } } },
                orderBy: { createdAt: "asc" },
              },
            },
          },
        },
      },
    },
  })

  if (!student) redirect("/teacher/diagnostics")

  const displayName = student.user.name ?? student.user.email
  const latestDiag = student.diagnostics[0]

  const skipped = skippedLevels<string>(HEBREW_LEVELS, (latestDiag?.attempts ?? []).filter((a) => a.completedAt).map((a) => a.level))

  return (
    <div className="p-6 max-w-3xl mx-auto">
      {/* Back */}
      <Link href="/teacher/diagnostics" className="inline-flex items-center gap-1 text-small text-muted-foreground hover:text-foreground mb-5 transition-colors">
        <ChevronLeft className="w-4 h-4 rtl:-scale-x-100" />
        Все диагностики
      </Link>

      {/* Student header */}
      <div className="flex items-start justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary text-lead">
            {displayName?.charAt(0)?.toUpperCase() ?? "?"}
          </div>
          <div>
            <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">{displayName}</h1>
            <p className="text-small text-muted-foreground">
              Текущий уровень: <span className="font-medium text-foreground">{getLevelLabel(student.currentLevel, "ru")}</span>
            </p>
          </div>
        </div>
        <a href={`/show/${student.isKid || student.schoolGrade ? "kids-test" : "diagnostic"}?student=${student.id}`} target="_blank" rel="noopener" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-chip border px-3 text-small font-medium hover:bg-muted">
          <Presentation className="h-4 w-4" aria-hidden="true" /> Провести тест
        </a>
      </div>

      <KidsTestResults studentId={student.id} />

      {!latestDiag ? (
        <div className="bg-card border rounded-card p-8 text-center text-muted-foreground">
          <Clock className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p>Ученик ещё не проходил диагностику</p>
        </div>
      ) : (
        <>
          {/* Latest diagnostic summary */}
          <div className="bg-card border rounded-card p-5 mb-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-foreground">Последняя диагностика</h2>
              <div className="flex items-center gap-2">
                {latestDiag.status === "COMPLETED" && (
                  <Badge className="bg-green-100 text-green-700 hover:bg-green-100">Завершена</Badge>
                )}
                {latestDiag.status === "IN_PROGRESS" && (
                  <Badge className="bg-orange-100 text-orange-700 hover:bg-orange-100">В процессе</Badge>
                )}
                {latestDiag.status === "ABANDONED" && (
                  <Badge variant="secondary">Прервана</Badge>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="bg-muted/50 rounded-chip p-3">
                <div className="text-label text-muted-foreground mb-1">Дата</div>
                <div className="text-small font-medium">
                  {new Date(latestDiag.startedAt).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" })}
                </div>
              </div>
              <div className="bg-muted/50 rounded-chip p-3">
                <div className="text-label text-muted-foreground mb-1">Уровней проверено</div>
                <div className="text-small font-medium">{latestDiag.attempts.filter((a) => a.completedAt).length}</div>
              </div>
              {latestDiag.finalLevel && (
                <div className="bg-muted/50 rounded-chip p-3">
                  <div className="text-label text-muted-foreground mb-1">Итоговый уровень</div>
                  <div className="text-small font-semibold text-primary">{getLevelLabel(latestDiag.finalLevel, "ru")}</div>
                </div>
              )}
              {latestDiag.adjustedLevel && (
                <div className="bg-violet-50 dark:bg-violet-950/20 rounded-chip p-3 border border-violet-200 dark:border-violet-800">
                  <div className="text-label text-muted-foreground mb-1">Скорректирован учителем</div>
                  <div className="text-small font-semibold text-violet-700 dark:text-violet-300">
                    {getLevelLabel(latestDiag.adjustedLevel, "ru")}
                  </div>
                  {latestDiag.adjustmentNote && (
                    <p className="text-label text-muted-foreground mt-1 italic">{latestDiag.adjustmentNote}</p>
                  )}
                </div>
              )}
            </div>

            {/* Level-by-level breakdown */}
            {latestDiag.attempts.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-label font-semibold text-muted-foreground uppercase tracking-wide">По уровням</h3>
                {skipped.length > 0 && (
                  <p className="text-small text-muted-foreground">Пропущены как лёгкие: {skipped.map((l) => getLevelLabel(l, "ru")).join(", ")}</p>
                )}
                {latestDiag.attempts.filter((a) => a.completedAt).map((attempt) => {
                  const pct = attempt.total > 0 ? Math.round((attempt.score / attempt.total) * 100) : 0
                  return (
                    <div key={attempt.id} className="flex items-center gap-3">
                      <span className="text-small font-medium w-24 shrink-0">{getLevelLabel(attempt.level, "ru")}</span>
                      <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${attempt.passed ? "bg-green-500" : "bg-red-400"}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-small tabular-nums w-14 text-right">
                        {attempt.score}/{attempt.total}
                      </span>
                      {attempt.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Adjust level form */}
          {latestDiag.status === "COMPLETED" && (
            <div className="bg-card border rounded-card p-5 mb-6">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-4 h-4 text-primary" />
                <h2 className="font-semibold text-foreground">Скорректировать уровень</h2>
              </div>
              <AdjustLevelForm
                diagSessionId={latestDiag.id}
                studentId={student.id}
                currentLevel={student.currentLevel}
                diagFinalLevel={latestDiag.finalLevel ?? student.currentLevel}
                currentAdjusted={latestDiag.adjustedLevel ?? null}
                currentNote={latestDiag.adjustmentNote ?? ""}
              />
            </div>
          )}

          {/* Answer details for latest attempt */}
          {latestDiag.attempts.length > 0 && (
            <div className="space-y-4">
              <h2 className="font-semibold text-foreground">Детали ответов</h2>
              {latestDiag.attempts.filter((a) => a.completedAt).map((attempt) => (
                <details key={attempt.id} className="bg-card border rounded-card overflow-hidden">
                  <summary className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-muted/30 transition-colors list-none">
                    <div className="flex items-center gap-3">
                      {attempt.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-green-500" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-400" />
                      )}
                      <span className="font-medium text-small">{getLevelLabel(attempt.level, "ru")}</span>
                      <span className="text-label text-muted-foreground">
                        {attempt.total === 100 ? `${attempt.score} баллов из 100` : `${attempt.score}/${attempt.total} правильных`}
                      </span>
                    </div>
                    <ChevronLeft className="w-4 h-4 text-muted-foreground rotate-[-90deg] rtl:-scale-x-100" />
                  </summary>
                  <div className="border-t divide-y">
                    {attempt.answers.map((ans, i) => ans.question.type === "WRITTEN" ? (
                      <div key={ans.id} className="px-4 py-3 space-y-2">
                        <div className="flex items-start gap-3">
                          <span className="text-label text-muted-foreground w-5 shrink-0 mt-0.5">{i + 1}.</span>
                          <p className="flex-1 text-small text-foreground">Письмо: {ans.question.textRu}</p>
                          <span className={`text-small font-medium tabular-nums ${ans.points === null ? "text-muted-foreground" : ans.isCorrect ? "text-green-600" : "text-red-500"}`}>
                            {ans.points === null ? "без оценки" : `${ans.points} из 100`}
                          </span>
                        </div>
                        <p className="hebrew-text whitespace-pre-line rounded-lg bg-muted/50 px-3 py-2 text-base" dir="rtl">{ans.answer}</p>
                        {ans.feedback && <p className="text-label text-muted-foreground">ChatGPT: {ans.feedback}</p>}
                      </div>
                    ) : (
                      <div key={ans.id} className="px-4 py-3 flex items-start gap-3">
                        <span className="text-label text-muted-foreground w-5 shrink-0 mt-0.5">{i + 1}.</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-small text-foreground line-clamp-2">{ans.question.textRu}</p>
                          <div className="flex items-center gap-3 mt-1 text-label">
                            <span className={ans.isCorrect ? "text-green-600" : "text-red-500"}>
                              Ответ: «{ans.answer}»
                            </span>
                            {!ans.isCorrect && (
                              <span className="text-muted-foreground">
                                Правильно: «{ans.question.correctAnswer}»
                              </span>
                            )}
                          </div>
                        </div>
                        {ans.isCorrect ? (
                          <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                        )}
                      </div>
                    ))}
                  </div>
                </details>
              ))}
            </div>
          )}

          {/* History — older diagnostics */}
          {student.diagnostics.length > 1 && (
            <div className="mt-8">
              <h2 className="text-small font-semibold text-muted-foreground uppercase tracking-wide mb-3">История диагностик</h2>
              <div className="space-y-2">
                {student.diagnostics.slice(1).map((d) => (
                  <div key={d.id} className="flex items-center gap-3 px-4 py-3 bg-muted/30 rounded-chip text-small text-muted-foreground">
                    <span>{new Date(d.startedAt).toLocaleDateString("ru-RU")}</span>
                    <span>·</span>
                    <span>{d.status === "COMPLETED" ? `Итог: ${getLevelLabel(d.finalLevel ?? "ZERO", "ru")}` : d.status}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
