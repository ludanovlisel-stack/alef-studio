export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import StudentLessonView from "@/components/student/StudentLessonView"

interface Props {
  params: Promise<{ id: string }>
  searchParams: Promise<{ preview?: string }>
}

export default async function StudentLessonPage({ params, searchParams }: Props) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const { id } = await params
  const { preview } = await searchParams
  const isPreview = preview === "1"

  const lesson = await db.lesson.findUnique({
    where: { id },
    include: {
      exercises: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      },
      flashcards: {
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
      },
    },
  })

  if (!lesson) redirect("/student/lessons")

  const studentProfile = await db.studentProfile.findUnique({ where: { userId: session.user.id } })
  if (!studentProfile) redirect("/student/setup")

  // Check access: either assigned lesson OR lesson belongs to a published course (course-based access)
  const assignment = await db.lessonAssignment.findFirst({
    where: {
      lessonId: id,
      studentId: studentProfile.id,
      status: { not: "SKIPPED" },
    },
  })

  // For course-based access: check lesson is in a published course
  const coursePosition = !assignment ? await db.lessonCoursePosition.findFirst({
    where: { lessonId: id, course: { isPublished: true } },
  }) : null

  if (!isPreview && !assignment && !coursePosition) redirect("/student/lessons")

  // Create or find lesson attempt
  let attemptId: string | undefined
  if (!isPreview && assignment) {
    const existing = await db.lessonAttempt.findFirst({
      where: { assignmentId: assignment.id, completedAt: null },
    })
    if (existing) {
      attemptId = existing.id
    } else {
      const created = await db.lessonAttempt.create({
        data: { assignmentId: assignment.id, isPreview: false },
      })
      attemptId = created.id
    }
  }

  // Load flashcard progress for this student
  const flashcardProgress = lesson.flashcards.length > 0
    ? await db.flashcardProgress.findMany({
        where: {
          studentId: studentProfile.id,
          flashcardId: { in: lesson.flashcards.map((f) => f.id) },
        },
      })
    : []

  const progressByCard = new Map(flashcardProgress.map((p) => [p.flashcardId, p]))

  return (
    <StudentLessonView
      lesson={{
        id: lesson.id,
        titleRu: lesson.titleRu,
        titleHe: lesson.titleHe ?? undefined,
        descriptionRu: lesson.descriptionRu ?? undefined,
        content: lesson.content,
        level: lesson.level,
        durationMinutes: lesson.durationMinutes ?? undefined,
        exercises: lesson.exercises.map((ex) => ({
          id: ex.id,
          type: ex.type,
          level: ex.level,
          titleRu: ex.titleRu ?? undefined,
          instructions: ex.instructions ?? undefined,
          content: ex.content as never,
          correctAnswer: ex.correctAnswer as never,
          explanation: ex.explanation ?? undefined,
          durationSeconds: ex.durationSeconds ?? undefined,
          sortOrder: ex.sortOrder,
          lessonId: ex.lessonId ?? undefined,
          hints: ex.hints as string[] | undefined,
        })),
        flashcards: lesson.flashcards.map((f) => {
          const p = progressByCard.get(f.id) ?? null
          return {
            id: f.id,
            wordHe: f.wordHe,
            wordHeVowels: f.wordHeVowels,
            translationRu: f.translationRu,
            partOfSpeech: f.partOfSpeech,
            exampleHe: f.exampleHe,
            exampleRu: f.exampleRu,
            progress: p ? { easeFactor: p.easeFactor, interval: p.interval, repetitions: p.repetitions, dueDate: p.dueDate } : null,
          }
        }),
      }}
      isPreview={isPreview}
      lessonAttemptId={attemptId}
    />
  )
}
