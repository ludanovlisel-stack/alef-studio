export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { ClipboardList, Clock, AlertCircle, CheckCircle2, ChevronRight, BookOpen } from "lucide-react"

export const metadata = { title: "Домашние задания" }

const STATUS_CONFIG = {
  NOT_STARTED: { label: "Не начато", color: "bg-blue-100 text-blue-700" },
  IN_PROGRESS: { label: "Выполняю", color: "bg-yellow-100 text-yellow-700" },
  SUBMITTED: { label: "Сдано", color: "bg-orange-100 text-orange-700" },
  REVIEWED: { label: "Проверено", color: "bg-green-100 text-green-700" },
  OVERDUE: { label: "Просрочено", color: "bg-red-100 text-red-700" },
} as const

export default async function StudentHomeworkPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const student = await db.studentProfile.findUnique({ where: { userId: session.user.id } })
  if (!student) redirect("/student/setup")

  const homeworks = await db.homeworkAssignment.findMany({
    where: { studentId: student.id },
    include: {
      lesson: { select: { id: true, titleRu: true } },
      submission: { select: { submittedAt: true } },
    },
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
  })

  const now = new Date()
  const pending = homeworks.filter((h) => ["NOT_STARTED", "IN_PROGRESS"].includes(h.status))
  const submitted = homeworks.filter((h) => h.status === "SUBMITTED")
  const reviewed = homeworks.filter((h) => h.status === "REVIEWED")

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Домашние задания</h1>
        <p className="text-sm text-muted-foreground mt-1">Задания от преподавателя</p>
      </div>

      {homeworks.length === 0 ? (
        <div className="text-center py-16 bg-card border rounded-xl">
          <ClipboardList className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-30" />
          <p className="text-muted-foreground">Заданий пока нет</p>
          <p className="text-sm text-muted-foreground mt-1">Преподаватель ещё не назначил домашние задания</p>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Ожидают выполнения */}
          {pending.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Нужно сделать ({pending.length})
              </h2>
              <div className="space-y-2">
                {pending.map((hw) => {
                  const isOverdue = hw.dueDate && hw.dueDate < now
                  return (
                    <Link key={hw.id} href={`/student/homework/${hw.id}`}
                      className="flex items-center gap-4 p-4 bg-card border rounded-xl hover:border-primary/40 hover:shadow-sm transition-all group">
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${isOverdue ? "bg-red-100" : "bg-primary/10"}`}>
                        {isOverdue
                          ? <AlertCircle className="w-4 h-4 text-red-500" />
                          : <ClipboardList className="w-4 h-4 text-primary" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                          <span className="font-medium text-sm text-foreground">{hw.title}</span>
                          {isOverdue && (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-medium">Просрочено</span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground">
                          {hw.lesson && <span className="flex items-center gap-1"><BookOpen className="w-3 h-3" />{hw.lesson.titleRu}</span>}
                          {hw.dueDate && (
                            <span className={`flex items-center gap-1 ${isOverdue ? "text-red-500" : ""}`}>
                              <Clock className="w-3 h-3" />
                              до {new Date(hw.dueDate).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}
                            </span>
                          )}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0 group-hover:text-primary transition-colors" />
                    </Link>
                  )
                })}
              </div>
            </section>
          )}

          {/* Сданы, ждут проверки */}
          {submitted.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                На проверке ({submitted.length})
              </h2>
              <div className="space-y-2 opacity-80">
                {submitted.map((hw) => (
                  <Link key={hw.id} href={`/student/homework/${hw.id}`}
                    className="flex items-center gap-4 p-4 bg-card border rounded-xl hover:border-primary/40 transition-all group">
                    <div className="w-9 h-9 rounded-full bg-orange-100 flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4 text-orange-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="font-medium text-sm text-foreground">{hw.title}</span>
                      {hw.submission && (
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Сдано {new Date(hw.submission.submittedAt).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}
                        </p>
                      )}
                    </div>
                    <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0 group-hover:text-primary transition-colors" />
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Проверены */}
          {reviewed.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Проверены ({reviewed.length})
              </h2>
              <div className="space-y-2 opacity-70">
                {reviewed.map((hw) => (
                  <Link key={hw.id} href={`/student/homework/${hw.id}`}
                    className="flex items-center gap-4 p-4 bg-card border rounded-xl hover:border-primary/40 transition-all group">
                    <div className="w-9 h-9 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-4 h-4 text-green-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="font-medium text-sm text-foreground">{hw.title}</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0 group-hover:text-primary transition-colors" />
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  )
}
