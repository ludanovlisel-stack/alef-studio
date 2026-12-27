export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import StudentLessonView from "@/components/student/StudentLessonView"
import { withShuffledOptions } from "@/lib/shuffle"
import { withoutTeacherNotes } from "@/lib/teacher-notes"
import { studentLessonAccess } from "@/server/services/lesson-access"
import { hiddenAnswerKey } from "@/lib/answer-key"
import { ownCards } from "@/server/services/own-words"
import { lessonTag } from "@/lib/own-words"
import { talkOf } from "@/lib/talk"
import { TalkLesson } from "@/components/lesson/TalkLesson"

interface Props {
  params: Promise<{ id: string }>
  searchParams: Promise<{ preview?: string; block?: string }>
}

export default async function StudentLessonPage({ params, searchParams }: Props) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const { id } = await params
  const { preview, block } = await searchParams
  // Only the teacher looks at a lesson without it being the student's
  const isPreview = preview === "1" && session.user.role === "TEACHER"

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
  let assignment = await db.lessonAssignment.findFirst({
    where: {
      lessonId: id,
      studentId: studentProfile.id,
      status: { not: "SKIPPED" },
    },
  })

  // Lessons open one by one, on the days of the classes (see lesson-access)
  if (!isPreview) {
    const access = await studentLessonAccess(studentProfile.id)
    if (!access.open.has(id)) redirect("/student/lessons")
    // A lesson of the student's course opened for the first time gets its place in the programme,
    // so that passing it is saved and counts in the progress (a lesson the teacher removed is not in the course order)
    if (!assignment && access.order.includes(id)) {
      const any = await db.lessonAssignment.findFirst({ where: { lessonId: id, studentId: studentProfile.id }, select: { id: true } })
      if (!any) {
        const last = await db.lessonAssignment.findFirst({
          where: { studentId: studentProfile.id },
          orderBy: { position: "desc" },
          select: { position: true },
        })
        assignment = await db.lessonAssignment.create({
          data: { lessonId: id, studentId: studentProfile.id, position: (last?.position ?? 0) + 1 },
        })
      }
    }
  }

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
    // Opening a lesson starts it in the program; a passed lesson stays passed when studied again
    if (assignment.status === "PENDING") {
      await db.lessonAssignment.update({ where: { id: assignment.id }, data: { status: "IN_PROGRESS", startedAt: new Date() } })
    }
  }

  // Answers already given in this attempt: the page shows them again after a reload (audit B-06).
  // The first answer to each exercise is the one that counts
  const earlier = attemptId
    ? await db.exerciseAttempt.findMany({
        where: { lessonAttemptId: attemptId, isPreview: false },
        orderBy: { createdAt: "asc" },
        select: { exerciseId: true, answer: true, isCorrect: true, score: true },
      })
    : []
  const firstAnswer = new Map<string, (typeof earlier)[number]>()
  for (const a of earlier) if (!firstAnswer.has(a.exerciseId)) firstAnswer.set(a.exerciseId, a)
  // Only the teacher's preview carries the answer key; a student gets it with the result of their answer (audit B-03)
  const showKey = isPreview && session.user.role === "TEACHER"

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

  // A conversation lesson has its own screen
  const talk = talkOf(lesson.metadata)
  if (talk) {
    return (
      <TalkLesson
        lesson={{ id: lesson.id, titleRu: lesson.titleRu }}
        talk={talk}
        words={lesson.flashcards.map((f) => ({ id: f.id, he: f.wordHeVowels || f.wordHe, ru: f.translationRu, kept: progressByCard.has(f.id) }))}
        mode={isPreview ? "preview" : "student"}
        attemptId={attemptId}
      />
    )
  }

  // Only notes the student may see: shared by the teacher or written by the student
  const lessonNotes = isPreview
    ? []
    : await db.note.findMany({
        where: {
          lessonId: id,
          deletedAt: null,
          OR: [{ studentId: studentProfile.id, isShared: true }, { authorId: session.user.id }],
        },
        orderBy: { updatedAt: "desc" },
        take: 10,
        select: { id: true, content: true, authorId: true, updatedAt: true },
      })

  // Words the student saved from this lesson
  const ownWords = isPreview
    ? []
    : await db.flashcard.findMany({
        where: { AND: [ownCards(studentProfile.id), { tags: { has: lessonTag(id) } }] },
        orderBy: { createdAt: "desc" },
        select: { id: true, wordHe: true, translationRu: true },
      })

  return (
    <StudentLessonView
      // Little Ember behaves as the teacher set it for children or for adults
      audience={studentProfile?.isKid ? "child" : "adult"}
      initialBlock={block === "exercises" || block === "flashcards" ? block : undefined}
      lesson={{
        id: lesson.id,
        titleRu: lesson.titleRu,
        titleHe: lesson.titleHe ?? undefined,
        descriptionRu: lesson.descriptionRu ?? undefined,
        // The teacher's notes (minute plan, answers) never reach a student
        content: session.user.role === "TEACHER" ? lesson.content : withoutTeacherNotes(lesson.content),
        level: lesson.level,
        durationMinutes: lesson.durationMinutes ?? undefined,
        exercises: lesson.exercises.map((ex) => {
          const answered = firstAnswer.get(ex.id)
          return {
          id: ex.id,
          type: ex.type,
          level: ex.level,
          titleRu: ex.titleRu ?? undefined,
          instructions: ex.instructions ?? undefined,
          content: withShuffledOptions(ex.content) as never,
          correctAnswer: (showKey || answered ? ex.correctAnswer : hiddenAnswerKey(ex.type, ex.correctAnswer, ex.content)) as never,
          explanation: showKey || answered ? ex.explanation ?? undefined : undefined,
          previous: answered
            ? {
                answer: answered.answer,
                isCorrect: answered.isCorrect,
                score: answered.score,
                pending: ex.type === "WRITTEN" && !answered.isCorrect,
              }
            : undefined,
          durationSeconds: ex.durationSeconds ?? undefined,
          sortOrder: ex.sortOrder,
          lessonId: ex.lessonId ?? undefined,
          hints: ex.hints as string[] | undefined,
          }
        }),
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
      ownWords={ownWords.map((w) => ({ id: w.id, he: w.wordHe, ru: w.translationRu }))}
      notes={lessonNotes.map((n) => ({
        id: n.id,
        text: n.content,
        fromTeacher: n.authorId !== session.user.id,
        date: n.updatedAt.toLocaleDateString("ru-RU", { day: "numeric", month: "short" }),
      }))}
    />
  )
}
