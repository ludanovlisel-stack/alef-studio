export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { getLevelLabel } from "@/lib/utils"
import { Baby, CheckCircle2, Clock, AlertCircle, ChevronRight, ListChecks, Presentation } from "lucide-react"
import Link from "next/link"
import { DiagnosticAdjust } from "@/components/teacher/DiagnosticAdjust"

export const metadata = { title: "Диагностика учеников" }

export default async function TeacherDiagnosticsPage() {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")

  const teacher = await db.teacherProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  })
  if (!teacher) redirect("/teacher")

  const students = await db.studentProfile.findMany({
    where: { teacherId: teacher.id, isActive: true, archivedAt: null },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      isKid: true,
      schoolGrade: true,
      currentLevel: true,
      diagnostics: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          id: true,
          status: true,
          finalLevel: true,
          adjustedLevel: true,
          completedAt: true,
          attempts: {
            select: { level: true, score: true, total: true, passed: true },
            orderBy: { createdAt: "asc" },
          },
        },
      },
    },
    orderBy: { firstName: "asc" },
  })

  const done = students.filter((s) => s.diagnostics[0]?.status === "COMPLETED")
  const pending = students.filter((s) => s.diagnostics[0]?.status !== "COMPLETED")

  return (
    <div className="p-5 max-w-2xl mx-auto space-y-6 pb-10">
      <div className="pt-1">
        <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Диагностика учеников</h1>
        <p className="text-muted-foreground text-small mt-1">
          Результаты вступительного теста и корректировка уровня
        </p>
        <div className="flex flex-wrap gap-2 mt-4">
          {/* For a trial lesson in Google Meet: the test on a shared screen, saved only if a student is picked at the end */}
          <a href="/show/diagnostic" target="_blank" rel="noopener" className="inline-flex items-center gap-2 rounded-chip bg-primary px-3 py-2 text-small font-medium text-primary-foreground hover:bg-primary/90">
            <Presentation className="h-4 w-4" /> Провести с учеником
          </a>
          <Link href="/teacher/diagnostics/questions" className="inline-flex items-center gap-2 rounded-chip border px-3 py-2 text-small font-medium hover:bg-muted">
            <ListChecks className="h-4 w-4" /> Вопросы диагностики
          </Link>
          <Link href="/teacher/diagnostics/kids" className="inline-flex items-center gap-2 rounded-chip border px-3 py-2 text-small font-medium hover:bg-muted">
            <Baby className="h-4 w-4" aria-hidden="true" /> Детский тест
          </Link>
        </div>
      </div>

      {/* Completed */}
      {done.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-label font-semibold uppercase tracking-widest text-muted-foreground px-1">
            Прошли тест — {done.length}
          </h2>
          {done.map((student) => {
            const diag = student.diagnostics[0]!
            const displayLevel = diag.adjustedLevel ?? diag.finalLevel ?? student.currentLevel
            const wasAdjusted = !!diag.adjustedLevel

            return (
              <div
                key={student.id}
                className="bg-white border rounded-card p-4 space-y-3"
              >
                {/* Header row */}
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-small">
                      {student.firstName} {student.lastName}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-label text-muted-foreground">
                        AI-уровень:{" "}
                        <strong className="text-foreground">
                          {getLevelLabel(diag.finalLevel ?? student.currentLevel, "ru")}
                        </strong>
                      </span>
                      {wasAdjusted && (
                        <span className="text-label text-violet-600 font-medium">
                          → скорректирован до{" "}
                          <strong>{getLevelLabel(diag.adjustedLevel!, "ru")}</strong>
                        </span>
                      )}
                    </div>
                  </div>
                  {diag.completedAt && (
                    <span className="text-label text-muted-foreground shrink-0">
                      {new Date(diag.completedAt).toLocaleDateString("ru-RU", {
                        day: "numeric",
                        month: "short",
                      })}
                    </span>
                  )}
                </div>

                {/* Level breakdown */}
                {diag.attempts.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {diag.attempts.map((att, i) => (
                      <span
                        key={i}
                        className={`text-label px-2.5 py-1 rounded-full font-medium ${
                          att.passed
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-100"
                            : "bg-red-50 text-red-700 border border-red-100"
                        }`}
                      >
                        {getLevelLabel(att.level, "ru")} {att.score}/{att.total}
                      </span>
                    ))}
                  </div>
                )}

                {/* Adjust level */}
                <DiagnosticAdjust
                  diagSessionId={diag.id}
                  studentId={student.id}
                  currentAdjusted={diag.adjustedLevel ?? diag.finalLevel ?? student.currentLevel}
                />
              </div>
            )
          })}
        </section>
      )}

      {/* Not done */}
      {pending.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-label font-semibold uppercase tracking-widest text-muted-foreground px-1">
            Ещё не прошли — {pending.length}
          </h2>
          {pending.map((student) => {
            const diag = student.diagnostics[0]
            const isInProgress = diag?.status === "IN_PROGRESS"
            return (
              <div
                key={student.id}
                className="bg-white border rounded-card p-4 flex items-center gap-3"
              >
                <div className="h-9 w-9 rounded-full bg-muted flex items-center justify-center shrink-0">
                  {isInProgress ? (
                    <Clock className="h-4 w-4 text-amber-500" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-muted-foreground/50" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-small">
                    {student.firstName} {student.lastName}
                  </p>
                  <p className="text-label text-muted-foreground">
                    {isInProgress ? "Тест в процессе" : "Тест не начат"}
                  </p>
                </div>
                <a href={`/show/${student.isKid || student.schoolGrade ? "kids-test" : "diagnostic"}?student=${student.id}`} target="_blank" rel="noopener" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-chip border px-3 text-small font-medium hover:bg-muted">
                  <Presentation className="h-4 w-4" aria-hidden="true" /> Провести
                </a>
              </div>
            )
          })}
        </section>
      )}

      {students.length === 0 && (
        <div className="text-center py-16 text-muted-foreground text-small">
          Нет активных учеников
        </div>
      )}
    </div>
  )
}
