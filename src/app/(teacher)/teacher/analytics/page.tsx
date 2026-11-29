export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { getLevelLabel, HEBREW_LEVELS } from "@/lib/utils"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import {
  Users, TrendingUp, CheckCircle, ClipboardList, BarChart2,
} from "lucide-react"

export const metadata = { title: "Аналитика" }

async function getAnalyticsData(teacherId: string) {
  const now = new Date()
  const monthAgo = new Date(now.getFullYear(), now.getMonth(), 1)

  const [students, levelCounts, completedThisMonth, pendingHomework] = await Promise.all([
    db.studentProfile.findMany({
      where: { teacherId, archivedAt: null },
      include: {
        user: { select: { email: true } },
        lessonAssignments: {
          where: { status: "COMPLETED" },
          select: { completedAt: true },
          orderBy: { completedAt: "desc" },
        },
        homeworks: {
          where: { status: "SUBMITTED" },
          select: { id: true },
        },
        diagnostics: {
          where: { status: "COMPLETED" },
          orderBy: { completedAt: "desc" },
          take: 1,
          select: { finalLevel: true, completedAt: true },
        },
      },
      orderBy: { firstName: "asc" },
    }),
    db.studentProfile.groupBy({
      by: ["currentLevel"],
      where: { teacherId, isActive: true, archivedAt: null },
      _count: { id: true },
    }),
    db.lessonAssignment.count({
      where: {
        status: "COMPLETED",
        completedAt: { gte: monthAgo },
        student: { teacherId },
      },
    }),
    db.homeworkAssignment.count({
      where: { status: "SUBMITTED", student: { teacherId } },
    }),
  ])

  const levelMap: Record<string, number> = {}
  for (const lc of levelCounts) {
    levelMap[lc.currentLevel] = lc._count.id
  }

  return { students, levelMap, completedThisMonth, pendingHomework }
}

export default async function AnalyticsPage() {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) redirect("/teacher")

  const { students, levelMap, completedThisMonth, pendingHomework } = await getAnalyticsData(teacher.id)

  const activeStudents = students.filter((s) => s.isActive)
  const totalCompleted = students.reduce((sum, s) => sum + s.lessonAssignments.length, 0)

  const stats = [
    { label: "Активных учеников", value: activeStudents.length, icon: Users, color: "text-blue-600", bg: "bg-blue-50 dark:bg-blue-950/30" },
    { label: "Уроков завершено (всего)", value: totalCompleted, icon: CheckCircle, color: "text-green-600", bg: "bg-green-50 dark:bg-green-950/30" },
    { label: "Уроков в этом месяце", value: completedThisMonth, icon: TrendingUp, color: "text-violet-600", bg: "bg-violet-50 dark:bg-violet-950/30" },
    { label: "Д/з на проверке", value: pendingHomework, icon: ClipboardList, color: "text-amber-600", bg: "bg-amber-50 dark:bg-amber-950/30" },
  ]

  return (
    <div className="p-6 space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">Аналитика</h1>
          <p className="text-muted-foreground text-sm mt-1">Прогресс учеников и статистика занятий</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{stat.label}</p>
                  <p className="text-3xl font-bold mt-1">{stat.value}</p>
                </div>
                <div className={`p-2 rounded-lg ${stat.bg}`}>
                  <stat.icon className={`h-5 w-5 ${stat.color}`} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Level distribution */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <BarChart2 className="h-4 w-4 text-violet-600" />
              Распределение по уровням
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {HEBREW_LEVELS.map((level) => {
              const count = levelMap[level] ?? 0
              const total = activeStudents.length || 1
              const pct = Math.round((count / total) * 100)
              return (
                <div key={level} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span>{getLevelLabel(level)}</span>
                    <span className="text-muted-foreground font-medium">{count}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-violet-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>

        {/* Student progress table */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Users className="h-4 w-4 text-blue-600" />
                Прогресс учеников
              </CardTitle>
            </CardHeader>
            <CardContent>
              {students.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">Нет учеников</p>
              ) : (
                <div className="space-y-1">
                  {/* Header */}
                  <div className="grid grid-cols-[1fr_auto_auto_auto] gap-3 px-3 py-1 text-xs text-muted-foreground font-medium">
                    <span>Ученик</span>
                    <span className="text-right">Уровень</span>
                    <span className="text-right">Уроков</span>
                    <span className="text-right">Д/з</span>
                  </div>
                  {students.map((student) => {
                    const lastActivity = student.lessonAssignments[0]?.completedAt
                    const lessonsCompleted = student.lessonAssignments.length
                    const homeworkPending = student.homeworks.length

                    return (
                      <Link
                        key={student.id}
                        href={`/teacher/students/${student.id}`}
                        className="grid grid-cols-[1fr_auto_auto_auto] gap-3 px-3 py-2 rounded-lg hover:bg-muted/30 items-center"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">
                            {student.firstName} {student.lastName}
                          </p>
                          {lastActivity && (
                            <p className="text-xs text-muted-foreground">
                              Активен: {new Date(lastActivity).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}
                            </p>
                          )}
                        </div>
                        <Badge variant="outline" className="text-xs whitespace-nowrap">
                          {getLevelLabel(student.currentLevel)}
                        </Badge>
                        <span className="text-sm font-medium text-right">{lessonsCompleted}</span>
                        <span className={`text-sm font-medium text-right ${homeworkPending > 0 ? "text-amber-600" : "text-muted-foreground"}`}>
                          {homeworkPending}
                        </span>
                      </Link>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
