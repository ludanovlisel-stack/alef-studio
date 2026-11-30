export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { getLevelLabel } from "@/lib/utils"
import { BookOpen, Clock, ChevronRight, CheckCircle2 } from "lucide-react"

export default async function StudentLessonsPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const studentProfile = await db.studentProfile.findUnique({ where: { userId: session.user.id } })
  if (!studentProfile) redirect("/student/setup")

  const assignments = await db.lessonAssignment.findMany({
    where: { studentId: studentProfile.id, status: { not: "SKIPPED" } },
    include: { lesson: true },
    orderBy: { position: "asc" },
  })

  // Get completed attempts grouped by assignment
  const completedAssignmentIds = new Set(
    assignments
      .filter((a) => a.status === "COMPLETED")
      .map((a) => a.id)
  )

  const publishedAssignments = assignments.filter((a) => a.lesson.status === "PUBLISHED")

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto">
      <div className="mb-5 sm:mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-foreground">Мои уроки</h1>
        <p className="text-muted-foreground text-sm mt-1">
          {publishedAssignments.length} уроков доступно
        </p>
      </div>

      {publishedAssignments.length === 0 ? (
        <div className="text-center py-20">
          <BookOpen className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-40" />
          <h2 className="text-lg font-medium text-foreground mb-2">Уроков пока нет</h2>
          <p className="text-muted-foreground">Преподаватель ещё не назначил уроки</p>
        </div>
      ) : (
        <div className="space-y-3">
          {publishedAssignments.map((assignment, idx) => {
            const lesson = assignment.lesson
            const done = completedAssignmentIds.has(assignment.id)
            return (
              <Link key={assignment.id} href={`/student/lessons/${lesson.id}`} className="block">
                <div className={`flex items-center gap-4 p-4 bg-card border rounded-xl hover:border-primary/40 transition-colors ${done ? "border-green-200 dark:border-green-900" : "border-border"}`}>
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${done ? "bg-green-100 text-green-700" : "bg-muted text-muted-foreground"}`}>
                    {done ? <CheckCircle2 className="w-5 h-5" /> : idx + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <Badge variant="secondary" className="text-xs">{getLevelLabel(lesson.level, "ru")}</Badge>
                      {lesson.durationMinutes && (
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {lesson.durationMinutes} мин
                        </span>
                      )}
                    </div>
                    <p className="font-medium text-foreground text-sm truncate">{lesson.titleRu}</p>
                    {lesson.descriptionRu && (
                      <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{lesson.descriptionRu}</p>
                    )}
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
