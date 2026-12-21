export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { ChevronLeft, BookOpen, Clock, User, CheckCircle2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { ReviewHomeworkForm } from "@/components/teacher/ReviewHomeworkForm"
import { HomeworkTeacherActions } from "@/components/teacher/HomeworkTeacherActions"
import { HomeworkResults } from "@/components/homework/HomeworkResults"
import { homeworkExercises, type HomeworkAnswers } from "@/lib/homework-exercises"
import { AttachmentList } from "@/components/attachments/Attachments"
import { toAttachmentView } from "@/server/services/attachments"

interface Props { params: Promise<{ id: string }> }

const STATUS_LABELS: Record<string, string> = {
  NOT_STARTED: "Не начато",
  IN_PROGRESS: "Выполняется",
  SUBMITTED: "На проверке",
  REVIEWED: "Проверено",
  OVERDUE: "Просрочено",
}

export default async function HomeworkDetailPage({ params }: Props) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) redirect("/login")

  const { id } = await params

  const hw = await db.homeworkAssignment.findFirst({
    where: { id, student: { teacherId: teacher.id } },
    include: {
      student: { include: { user: { select: { name: true, email: true } } } },
      lesson: { select: { id: true, titleRu: true } },
      submission: true,
      attachments: { orderBy: { createdAt: "asc" } },
    },
  })

  if (!hw) redirect("/teacher/homework")

  const displayName = hw.student.user.name ?? hw.student.user.email
  const exercises = homeworkExercises(hw.exercises)
  const submissionText = hw.submission
    ? (hw.submission.answers as { text?: string })?.text ?? ""
    : null

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <Link href="/teacher/homework" className="inline-flex items-center gap-1 text-small text-muted-foreground hover:text-foreground mb-5 transition-colors">
        <ChevronLeft className="w-4 h-4 rtl:-scale-x-100" /> Все задания
      </Link>

      {/* Header */}
      <div className="bg-card border rounded-card p-5 mb-5">
        <div className="flex flex-wrap items-start justify-between gap-y-3 gap-4 mb-3">
          <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">{hw.title}</h1>
          <Badge className={
            hw.status === "SUBMITTED" ? "bg-orange-100 text-orange-700 hover:bg-orange-100" :
            hw.status === "REVIEWED" ? "bg-green-100 text-green-700 hover:bg-green-100" :
            "bg-gray-100 text-gray-700 hover:bg-gray-100"
          }>
            {STATUS_LABELS[hw.status] ?? hw.status}
          </Badge>
        </div>

        <div className="flex flex-wrap gap-4 text-small text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <User className="w-3.5 h-3.5" />
            {displayName}
          </span>
          {hw.lesson && (
            <Link href={`/teacher/lessons/${hw.lesson.id}`} className="flex items-center gap-1.5 hover:text-primary transition-colors">
              <BookOpen className="w-3.5 h-3.5" />
              {hw.lesson.titleRu}
            </Link>
          )}
          {hw.dueDate && (
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Срок: {new Date(hw.dueDate).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}
            </span>
          )}
        </div>

        {hw.instructions && (
          <div className="mt-4 pt-4 border-t border-border">
            <p className="text-label font-semibold text-muted-foreground uppercase tracking-wide mb-2">{exercises.length ? "Письменное задание" : "Инструкция"}</p>
            <p className="text-small text-foreground whitespace-pre-wrap">{hw.instructions}</p>
          </div>
        )}
        {exercises.length > 0 && (
          <p className="text-label text-muted-foreground mt-3">+ {exercises.length} упражнений с автопроверкой{hw.isAiGenerated ? " (составлены ИИ)" : ""}</p>
        )}
        <HomeworkTeacherActions hw={{
          id: hw.id, title: hw.title, instructions: hw.instructions, submitted: !!hw.submission,
          dueDate: hw.dueDate ? hw.dueDate.toISOString().slice(0, 10) : null,
        }} />
      </div>

      {exercises.length > 0 && hw.submission && (
        <HomeworkResults exercises={exercises} answers={hw.submission.answers as HomeworkAnswers | null} showAnswers />
      )}

      {/* Submission */}
      {submissionText !== null ? (
        <div className="bg-card border rounded-card p-5 mb-5">
          <p className="text-label font-semibold text-muted-foreground uppercase tracking-wide mb-3">
            Ответ ученика
            {hw.submittedAt && (
              <span className="normal-case font-normal ms-2">
                · {new Date(hw.submittedAt).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" })}
              </span>
            )}
          </p>
          <p className="text-small text-foreground whitespace-pre-wrap leading-relaxed bg-muted/40 rounded-chip p-4">
            {submissionText || <span className="text-muted-foreground italic">{hw.attachments.length ? "Ответ — во вложениях" : "Ученик не написал текст"}</span>}
          </p>
          <AttachmentList items={hw.attachments.map(toAttachmentView)} tone="light" className="mt-3" />
        </div>
      ) : (
        <div className="bg-muted/30 border border-dashed rounded-card p-6 text-center text-small text-muted-foreground mb-5">
          Ученик ещё не сдал задание
        </div>
      )}

      {/* Review form or existing review */}
      {hw.status === "REVIEWED" ? (
        <div className="bg-card border rounded-card p-5">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle2 className="w-4 h-4 text-green-500" />
            <p className="text-small font-semibold text-foreground">Проверено</p>
            {hw.score !== null && <span className="text-small text-muted-foreground">· {hw.score}/100</span>}
          </div>
          {hw.feedback && (
            <p className="text-small text-foreground whitespace-pre-wrap">{hw.feedback}</p>
          )}
          <ReviewHomeworkForm homeworkId={hw.id} initialFeedback={hw.feedback ?? ""} initialScore={hw.score ?? undefined} />
        </div>
      ) : hw.submission ? (
        <div className="bg-card border rounded-card p-5">
          <p className="text-small font-semibold text-foreground mb-4">Оставить отзыв</p>
          <ReviewHomeworkForm homeworkId={hw.id} />
        </div>
      ) : null}
    </div>
  )
}
