export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { ChevronLeft, BookOpen, Clock, CheckCircle2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { SubmitHomeworkForm } from "@/components/student/SubmitHomeworkForm"
import { HomeworkExercisesForm } from "@/components/student/HomeworkExercisesForm"
import { HomeworkResults } from "@/components/homework/HomeworkResults"
import { homeworkExercises, type HomeworkAnswers } from "@/lib/homework-exercises"

interface Props { params: Promise<{ id: string }> }

export default async function StudentHomeworkDetailPage({ params }: Props) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const student = await db.studentProfile.findUnique({ where: { userId: session.user.id } })
  if (!student) redirect("/student/setup")

  const { id } = await params

  const hw = await db.homeworkAssignment.findFirst({
    where: { id, studentId: student.id },
    include: {
      lesson: { select: { id: true, titleRu: true } },
      submission: true,
    },
  })

  if (!hw) redirect("/student/homework")

  const submissionText = hw.submission
    ? (hw.submission.answers as { text?: string })?.text ?? ""
    : null

  const exercises = homeworkExercises(hw.exercises)
  const answers = (hw.submission?.answers ?? null) as HomeworkAnswers | null

  const isReviewed = hw.status === "REVIEWED"
  const isSubmitted = hw.status === "SUBMITTED"

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <Link href="/student/homework" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-5 transition-colors">
        <ChevronLeft className="w-4 h-4" /> Все задания
      </Link>

      {/* Header */}
      <div className="bg-card border rounded-xl p-5 mb-5">
        <div className="flex items-start justify-between gap-4 mb-3">
          <h1 className="text-xl font-bold text-foreground">{hw.title}</h1>
          {isReviewed && <Badge className="bg-green-100 text-green-700 hover:bg-green-100 shrink-0">Проверено</Badge>}
          {isSubmitted && <Badge className="bg-orange-100 text-orange-700 hover:bg-orange-100 shrink-0">Ждёт проверки</Badge>}
        </div>

        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
          {hw.lesson && (
            <Link href={`/student/lessons/${hw.lesson.id}`} className="flex items-center gap-1.5 hover:text-primary transition-colors">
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
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">{exercises.length ? "Письменное задание" : "Задание"}</p>
            <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">{hw.instructions}</p>
          </div>
        )}
      </div>

      {/* Reviewed: show feedback */}
      {isReviewed && (
        <div className="bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 rounded-xl p-5 mb-5">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle2 className="w-4 h-4 text-green-600" />
            <p className="text-sm font-semibold text-green-800 dark:text-green-200">Задание проверено</p>
            {hw.score !== null && (
              <span className="text-sm text-green-700 dark:text-green-300">· {hw.score}/100</span>
            )}
          </div>
          {hw.feedback && (
            <p className="text-sm text-green-900 dark:text-green-100 whitespace-pre-wrap">{hw.feedback}</p>
          )}
        </div>
      )}

      {exercises.length > 0 && hw.submission && <HomeworkResults exercises={exercises} answers={answers} showAnswers />}

      {/* Submission or submit form */}
      {exercises.length > 0 && !hw.submission ? (
        <HomeworkExercisesForm homeworkId={hw.id} exercises={exercises} level={student.currentLevel} hasWritingTask={!!hw.instructions} />
      ) : submissionText !== null ? (
        <div className="bg-card border rounded-xl p-5">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
            Ваш ответ
            {hw.submittedAt && (
              <span className="normal-case font-normal ml-2">
                · {new Date(hw.submittedAt).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}
              </span>
            )}
          </p>
          <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed bg-muted/40 rounded-lg p-4">
            {submissionText || <span className="text-muted-foreground italic">Ответ без текста</span>}
          </p>
          {!isReviewed && (
            <div className="mt-4 pt-4 border-t border-border">
              <p className="text-xs text-muted-foreground mb-3">Хотите изменить ответ?</p>
              <SubmitHomeworkForm homeworkId={hw.id} initialText={submissionText} />
            </div>
          )}
        </div>
      ) : (
        <div className="bg-card border rounded-xl p-5">
          <p className="text-sm font-semibold text-foreground mb-4">Ваш ответ</p>
          <SubmitHomeworkForm homeworkId={hw.id} />
        </div>
      )}
    </div>
  )
}
