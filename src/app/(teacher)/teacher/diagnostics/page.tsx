export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { getLevelLabel } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { ChevronRight, ClipboardCheck, User, AlertCircle } from "lucide-react"

export const metadata = { title: "Диагностика" }

const LEVEL_COLORS: Record<string, string> = {
  ZERO: "bg-gray-100 text-gray-700",
  ALEF: "bg-blue-100 text-blue-700",
  ALEF_PLUS: "bg-cyan-100 text-cyan-700",
  BET: "bg-green-100 text-green-700",
  GIMEL: "bg-yellow-100 text-yellow-700",
  DALET: "bg-orange-100 text-orange-700",
  HE: "bg-red-100 text-red-700",
  YAEL: "bg-purple-100 text-purple-700",
}

export default async function DiagnosticsPage() {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) redirect("/login")

  const students = await db.studentProfile.findMany({
    where: { teacherId: teacher.id, archivedAt: null },
    include: {
      user: { select: { name: true, email: true } },
      diagnostics: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: {
          attempts: {
            orderBy: { createdAt: "asc" },
            include: { _count: { select: { answers: true } } },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  })

  // Level distribution
  const levelCounts: Record<string, number> = {}
  for (const s of students) {
    const level = s.currentLevel
    levelCounts[level] = (levelCounts[level] ?? 0) + 1
  }

  const withDiag = students.filter((s) => s.diagnostics.length > 0)
  const withoutDiag = students.filter((s) => s.diagnostics.length === 0)
  const inProgress = students.filter((s) => s.diagnostics[0]?.status === "IN_PROGRESS")

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Диагностика</h1>
        <p className="text-muted-foreground text-sm mt-1">Результаты диагностики уровня иврита по ученикам</p>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
        <div className="bg-card border rounded-xl p-4">
          <div className="text-2xl font-bold text-foreground">{students.length}</div>
          <div className="text-xs text-muted-foreground mt-0.5">Всего учеников</div>
        </div>
        <div className="bg-card border rounded-xl p-4">
          <div className="text-2xl font-bold text-green-600">{withDiag.length}</div>
          <div className="text-xs text-muted-foreground mt-0.5">Прошли диагностику</div>
        </div>
        <div className="bg-card border rounded-xl p-4">
          <div className="text-2xl font-bold text-orange-500">{inProgress.length}</div>
          <div className="text-xs text-muted-foreground mt-0.5">В процессе</div>
        </div>
        <div className="bg-card border rounded-xl p-4">
          <div className="text-2xl font-bold text-muted-foreground">{withoutDiag.length}</div>
          <div className="text-xs text-muted-foreground mt-0.5">Не проходили</div>
        </div>
      </div>

      {/* Level distribution */}
      {Object.keys(levelCounts).length > 0 && (
        <div className="bg-card border rounded-xl p-4 mb-8">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Распределение по уровням</h2>
          <div className="flex flex-wrap gap-2">
            {Object.entries(levelCounts).map(([level, count]) => (
              <div key={level} className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${LEVEL_COLORS[level] ?? "bg-muted text-foreground"}`}>
                <span>{getLevelLabel(level, "ru")}</span>
                <span className="font-bold">{count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {students.length === 0 ? (
        <div className="text-center py-16">
          <User className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-30" />
          <p className="text-muted-foreground">Нет учеников</p>
        </div>
      ) : (
        <div className="space-y-2">
          {students.map((student) => {
            const diag = student.diagnostics[0]
            const hasCompleted = diag?.status === "COMPLETED"
            const isInProgress = diag?.status === "IN_PROGRESS"
            const displayName = student.user.name ?? student.user.email

            return (
              <Link
                key={student.id}
                href={`/teacher/diagnostics/${student.id}`}
                className="flex items-center gap-4 p-4 bg-card border rounded-xl hover:border-primary/40 hover:shadow-sm transition-all group"
              >
                {/* Avatar */}
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 font-semibold text-primary">
                  {displayName?.charAt(0)?.toUpperCase() ?? "?"}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                    <span className="font-medium text-foreground text-sm">{displayName}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${LEVEL_COLORS[student.currentLevel] ?? "bg-muted"}`}>
                      {getLevelLabel(student.currentLevel, "ru")}
                    </span>
                    {isInProgress && (
                      <Badge className="text-xs bg-orange-100 text-orange-700 hover:bg-orange-100">В процессе</Badge>
                    )}
                    {!diag && (
                      <span className="text-xs text-muted-foreground">не проходил(а)</span>
                    )}
                  </div>
                  {hasCompleted && diag && (
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <ClipboardCheck className="w-3 h-3" />
                        {diag.attempts.length} уровней проверено
                      </span>
                      {diag.finalLevel && (
                        <span>Итог: {getLevelLabel(diag.finalLevel, "ru")}</span>
                      )}
                      {diag.adjustedLevel && diag.adjustedLevel !== diag.finalLevel && (
                        <span className="text-violet-600">скорр.: {getLevelLabel(diag.adjustedLevel, "ru")}</span>
                      )}
                    </div>
                  )}
                </div>

                {!diag && (
                  <AlertCircle className="w-4 h-4 text-muted-foreground/40 shrink-0" />
                )}
                <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0 group-hover:text-primary transition-colors" />
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
