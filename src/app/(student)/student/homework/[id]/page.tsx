export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { ChevronLeft, BookOpen, Clock, CheckCircle2 } from "lucide-react"
import { SubmitHomeworkForm } from "@/components/student/SubmitHomeworkForm"
import { AttachmentList } from "@/components/attachments/Attachments"
import { toAttachmentView } from "@/server/services/attachments"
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
      attachments: { orderBy: { createdAt: "asc" } },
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
    <div className="mx-auto max-w-3xl px-5 py-6 sm:px-8 sm:py-8">
      <Link href="/student/homework" className="ds-press lx-btn-ghost mb-5 inline-flex h-11 items-center gap-2 rounded-full px-4 text-small font-medium">
        <ChevronLeft className="w-4 h-4 rtl:rotate-180" /> Все задания
      </Link>

      {/* Header */}
      <div className="lx-glass lx-rim mb-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-y-3 gap-4 mb-3">
          <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">{hw.title}</h1>
          {isReviewed && <span className="shrink-0 rounded-full border border-lx-glow/50 px-3 py-1 text-label font-semibold text-lx-glow">Проверено</span>}
          {isSubmitted && <span className="shrink-0 rounded-full border border-lx-sand/50 px-3 py-1 text-label font-semibold text-lx-sand">Ждёт проверки</span>}
        </div>

        <div className="flex flex-wrap gap-4 text-small text-muted-foreground">
          {hw.lesson && (
            <Link href={`/student/lessons/${hw.lesson.id}`} className="flex items-center gap-1.5 text-lx-cream transition-colors hover:text-lx-text">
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
          <div className="mt-4 pt-4 border-t border-lx-cream/14">
            <p className="text-label font-semibold text-lx-sand/85 uppercase tracking-[0.16em] mb-2">{exercises.length ? "Письменное задание" : "Задание"}</p>
            <p className="text-body text-lx-text whitespace-pre-wrap leading-relaxed">{hw.instructions}</p>
          </div>
        )}
      </div>

      {/* Reviewed: show feedback */}
      {isReviewed && (
        <div className="lx-glass mb-5 p-5 !border-lx-glow/45 bg-[linear-gradient(135deg,rgb(var(--lx-tint-teal,40_124_121)/0.32),rgb(var(--lx-tint,8_52_55)/0.86))]">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle2 className="w-4 h-4 text-lx-glow" />
            <p className="text-small font-semibold text-lx-text">Задание проверено</p>
            {hw.score !== null && (
              <span className="text-small font-semibold text-lx-glow">· {hw.score}/100</span>
            )}
          </div>
          {hw.feedback && (
            <p className="text-body text-lx-cream whitespace-pre-wrap leading-relaxed">{hw.feedback}</p>
          )}
        </div>
      )}

      {exercises.length > 0 && hw.submission && <HomeworkResults exercises={exercises} answers={answers} showAnswers />}

      {/* Submission or submit form */}
      {exercises.length > 0 && !hw.submission ? (
        <HomeworkExercisesForm homeworkId={hw.id} exercises={exercises} level={student.currentLevel} hasWritingTask={!!hw.instructions} />
      ) : submissionText !== null ? (
        <div className="lx-glass lx-rim p-5 sm:p-6">
          <p className="text-label font-semibold text-lx-sand/85 uppercase tracking-[0.16em] mb-3">
            Ваш ответ
            {hw.submittedAt && (
              <span className="normal-case tracking-normal font-normal text-lx-muted ml-2">
                · {new Date(hw.submittedAt).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}
              </span>
            )}
          </p>
          <p className="text-body text-lx-text whitespace-pre-wrap leading-relaxed rounded-card border border-lx-cream/14 bg-lx-deep/45 p-4">
            {submissionText || <span className="text-muted-foreground italic">{hw.attachments.length ? "Ответ — во вложениях" : "Ответ без текста"}</span>}
          </p>
          <AttachmentList items={hw.attachments.map(toAttachmentView)} className="mt-3" />
          {!isReviewed && (
            <div className="mt-4 pt-4 border-t border-lx-cream/14">
              <p className="text-label text-lx-muted mb-3">Хотите изменить ответ?</p>
              <SubmitHomeworkForm homeworkId={hw.id} initialText={submissionText} />
            </div>
          )}
        </div>
      ) : (
        <div className="lx-glass lx-rim p-5 sm:p-6">
          <p className="text-label font-semibold text-lx-sand/85 uppercase tracking-[0.16em] mb-4">Ваш ответ</p>
          <SubmitHomeworkForm homeworkId={hw.id} />
        </div>
      )}
    </div>
  )
}
