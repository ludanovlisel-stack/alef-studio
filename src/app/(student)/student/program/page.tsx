export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { getLevelLabel } from "@/lib/utils"
import { BookOpen, ChevronRight, CheckCircle2, Clock, Lock } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { closedLabel, studentLessonAccess } from "@/server/services/lesson-access"

export const metadata = { title: "Моя программа" }

export default async function StudentProgramPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
    include: {
      studyPrograms: {
        where: { isActive: true },
        orderBy: { startDate: "asc" },
        take: 1,
      },
      lessonAssignments: {
        include: { lesson: { select: { id: true, titleRu: true, level: true, durationMinutes: true, descriptionRu: true, status: true } } },
        orderBy: { position: "asc" },
      },
    },
  })

  if (!student) redirect("/login")

  const access = await studentLessonAccess(student.id)
  const program = student.studyPrograms[0]
  const assignments = student.lessonAssignments.filter((a) => a.lesson.status !== "ARCHIVED" && a.status !== "SKIPPED")

  const completedCount = assignments.filter((a) => a.status === "COMPLETED").length
  const totalCount = assignments.length

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Моя программа</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {totalCount > 0
            ? `${completedCount} из ${totalCount} уроков пройдено`
            : "Преподаватель ещё не назначил программу обучения"}
        </p>
      </div>

      {/* Program info */}
      {program && (
        <div className="bg-card border rounded-xl p-5">
          <h2 className="font-semibold text-foreground mb-2">{program.title}</h2>
          <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
            <span>Уровень: <span className="font-medium text-foreground">{getLevelLabel(program.level)}</span></span>
            <span>{program.lessonsPerWeek} занятий/нед · {program.minutesPerLesson} мин</span>
            {program.startDate && (
              <span>Старт: {new Date(program.startDate).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}</span>
            )}
          </div>
          {program.goals && (
            <p className="text-sm text-muted-foreground mt-3 border-t pt-3">{program.goals}</p>
          )}
        </div>
      )}

      {/* Progress bar */}
      {totalCount > 0 && (
        <div className="bg-card border rounded-xl p-4">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="text-muted-foreground">Прогресс</span>
            <span className="font-medium">{completedCount}/{totalCount}</span>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all"
              style={{ width: `${totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0}%` }}
            />
          </div>
        </div>
      )}

      {/* Lessons list */}
      {assignments.length === 0 ? (
        <div className="text-center py-16">
          <BookOpen className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-30" />
          <p className="text-muted-foreground">Уроки ещё не назначены</p>
        </div>
      ) : (
        <div className="space-y-2">
          {assignments.map((assignment, idx) => {
            const lesson = assignment.lesson
            const done = assignment.status === "COMPLETED"
            const inProgress = assignment.status === "IN_PROGRESS"
            const open = access.open.has(lesson.id)
            const isNext = open && !done && idx === assignments.findIndex((a) => a.status !== "COMPLETED")
            // A lesson that is not open yet is the same row without the link
            const Row = open ? Link : ClosedRow

            return (
              <Row
                key={assignment.id}
                href={`/student/lessons/${lesson.id}`}
                className={`flex items-center gap-4 p-4 bg-card border rounded-xl hover:border-primary/40 transition-colors group ${
                  done ? "opacity-70" : ""
                } ${isNext ? "border-primary/30 shadow-sm" : ""}`}
              >
                {/* Number / status icon */}
                <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
                  done ? "bg-green-100 text-green-700" :
                  inProgress ? "bg-blue-100 text-blue-700" :
                  isNext ? "bg-primary/10 text-primary" :
                  "bg-muted text-muted-foreground"
                }`}>
                  {done ? <CheckCircle2 className="w-5 h-5" /> :
                   inProgress ? <Clock className="w-4 h-4" /> :
                   isNext ? idx + 1 :
                   <Lock className="w-3.5 h-3.5" />}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                    {isNext && <Badge className="text-xs bg-primary/10 text-primary hover:bg-primary/10">Следующий</Badge>}
                    <Badge variant="secondary" className="text-xs">{getLevelLabel(lesson.level)}</Badge>
                    {lesson.durationMinutes && (
                      <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                        <Clock className="w-3 h-3" /> {lesson.durationMinutes} мин
                      </span>
                    )}
                  </div>
                  <p className="font-medium text-sm text-foreground truncate">{lesson.titleRu}</p>
                  {open ? lesson.descriptionRu && (
                    <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{lesson.descriptionRu}</p>
                  ) : (
                    <p className="text-xs text-muted-foreground mt-0.5">{closedLabel(access, lesson.id)}</p>
                  )}
                </div>

                <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0 group-hover:text-primary transition-colors" />
              </Row>
            )
          })}
        </div>
      )}
    </div>
  )
}

function ClosedRow({ className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return <div className={`${className ?? ""} opacity-60 pointer-events-none`} aria-disabled="true">{children}</div>
}
