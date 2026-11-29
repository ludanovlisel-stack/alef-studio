export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Plus, ClipboardList, Clock, CheckCircle2, AlertCircle, ChevronRight, BookOpen } from "lucide-react"

export const metadata = { title: "Домашние задания" }

const STATUS_CONFIG = {
  NOT_STARTED: { label: "Не начато", color: "bg-gray-100 text-gray-700", icon: Clock },
  IN_PROGRESS: { label: "Выполняется", color: "bg-blue-100 text-blue-700", icon: Clock },
  SUBMITTED: { label: "На проверке", color: "bg-orange-100 text-orange-700", icon: AlertCircle },
  REVIEWED: { label: "Проверено", color: "bg-green-100 text-green-700", icon: CheckCircle2 },
  OVERDUE: { label: "Просрочено", color: "bg-red-100 text-red-700", icon: AlertCircle },
} as const

export default async function TeacherHomeworkPage() {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) redirect("/login")

  const students = await db.studentProfile.findMany({
    where: { teacherId: teacher.id, archivedAt: null },
    include: { user: { select: { name: true, email: true } } },
    orderBy: { createdAt: "asc" },
  })

  const studentIds = students.map((s) => s.id)

  const homeworks = await db.homeworkAssignment.findMany({
    where: { studentId: { in: studentIds } },
    include: {
      student: { include: { user: { select: { name: true, email: true } } } },
      lesson: { select: { titleRu: true } },
      submission: { select: { submittedAt: true } },
    },
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
  })

  const pending = homeworks.filter((h) => h.status === "SUBMITTED")
  const active = homeworks.filter((h) => ["NOT_STARTED", "IN_PROGRESS"].includes(h.status))
  const done = homeworks.filter((h) => ["REVIEWED", "OVERDUE"].includes(h.status))

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Домашние задания</h1>
          <p className="text-sm text-muted-foreground mt-1">Задания для учеников и их выполнение</p>
        </div>
        {students.length > 0 && (
          <Button asChild>
            <Link href="/teacher/homework/new">
              <Plus className="w-4 h-4 mr-2" />
              Новое задание
            </Link>
          </Button>
        )}
      </div>

      {students.length === 0 ? (
        <div className="text-center py-16 bg-card border rounded-xl">
          <ClipboardList className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-30" />
          <p className="text-muted-foreground mb-3">Сначала добавьте учеников</p>
          <Button asChild variant="outline">
            <Link href="/teacher/students/new">Добавить ученика</Link>
          </Button>
        </div>
      ) : homeworks.length === 0 ? (
        <div className="text-center py-16 bg-card border rounded-xl">
          <ClipboardList className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-30" />
          <p className="text-muted-foreground mb-4">Заданий пока нет</p>
          <Button asChild>
            <Link href="/teacher/homework/new">
              <Plus className="w-4 h-4 mr-2" />
              Создать первое задание
            </Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-8">
          {/* На проверке */}
          {pending.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-orange-500" />
                На проверке ({pending.length})
              </h2>
              <div className="space-y-2">
                {pending.map((hw) => <HomeworkRow key={hw.id} hw={hw} />)}
              </div>
            </section>
          )}

          {/* Активные */}
          {active.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Активные ({active.length})
              </h2>
              <div className="space-y-2">
                {active.map((hw) => <HomeworkRow key={hw.id} hw={hw} />)}
              </div>
            </section>
          )}

          {/* Завершённые */}
          {done.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Завершённые ({done.length})
              </h2>
              <div className="space-y-2 opacity-70">
                {done.map((hw) => <HomeworkRow key={hw.id} hw={hw} />)}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  )
}

function HomeworkRow({ hw }: {
  hw: {
    id: string
    title: string
    status: string
    dueDate: Date | null
    student: { user: { name: string | null; email: string } }
    lesson: { titleRu: string } | null
    submission: { submittedAt: Date } | null
  }
}) {
  const cfg = STATUS_CONFIG[hw.status as keyof typeof STATUS_CONFIG] ?? STATUS_CONFIG.NOT_STARTED
  const StatusIcon = cfg.icon
  const isOverdue = hw.dueDate && hw.dueDate < new Date() && hw.status === "NOT_STARTED"
  const displayName = hw.student.user.name ?? hw.student.user.email

  return (
    <Link
      href={`/teacher/homework/${hw.id}`}
      className="flex items-center gap-4 p-4 bg-card border rounded-xl hover:border-primary/40 hover:shadow-sm transition-all group"
    >
      {/* Avatar */}
      <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0 font-semibold text-primary text-sm">
        {displayName.charAt(0).toUpperCase()}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
          <span className="font-medium text-sm text-foreground">{hw.title}</span>
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex items-center gap-1 ${isOverdue ? "bg-red-100 text-red-700" : cfg.color}`}>
            <StatusIcon className="w-3 h-3" />
            {isOverdue ? "Просрочено" : cfg.label}
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span>{displayName}</span>
          {hw.lesson && (
            <span className="flex items-center gap-1">
              <BookOpen className="w-3 h-3" />
              {hw.lesson.titleRu}
            </span>
          )}
          {hw.dueDate && (
            <span className={isOverdue ? "text-red-500" : ""}>
              до {new Date(hw.dueDate).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}
            </span>
          )}
        </div>
      </div>

      <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0 group-hover:text-primary transition-colors" />
    </Link>
  )
}
