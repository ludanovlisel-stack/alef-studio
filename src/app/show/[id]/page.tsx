export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { notFound, redirect } from "next/navigation"
import { db } from "@/server/db"
import { withoutTeacherNotes } from "@/lib/teacher-notes"
import { withShuffledOptions } from "@/lib/shuffle"
import { ShowLesson } from "@/components/lesson/ShowLesson"
import { talkOf } from "@/lib/talk"
import { TalkLesson } from "@/components/lesson/TalkLesson"

export const metadata = { title: "Урок" }

// «Показать ученику»: the lesson for Google Meet — material, exercises and cards, without the teacher's notes.
// Outside the cabinet layout on purpose, so no menus or student names get on the shared screen. Nothing is saved.
export default async function ShowLessonPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")
  const { id } = await params

  const lesson = await db.lesson.findFirst({
    where: { id, authorId: session.user.id, deletedAt: null },
    include: {
      exercises: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
      flashcards: { where: { isActive: true }, orderBy: { createdAt: "asc" } },
    },
  })
  if (!lesson) notFound()

  const talk = talkOf(lesson.metadata)
  if (talk) {
    return <TalkLesson lesson={{ id: lesson.id, titleRu: lesson.titleRu }} talk={talk} mode="show"
      words={lesson.flashcards.map((f) => ({ id: f.id, he: f.wordHeVowels || f.wordHe, ru: f.translationRu, kept: false }))} />
  }

  return (
    <ShowLesson
      lesson={{
        id: lesson.id,
        titleRu: lesson.titleRu,
        titleHe: lesson.titleHe ?? undefined,
        descriptionRu: lesson.descriptionRu ?? undefined,
        content: withoutTeacherNotes(lesson.content),
        level: lesson.level,
        durationMinutes: lesson.durationMinutes ?? undefined,
        exercises: lesson.exercises.map((ex) => ({
          id: ex.id,
          type: ex.type,
          level: ex.level,
          titleRu: ex.titleRu ?? undefined,
          instructions: ex.instructions ?? undefined,
          content: withShuffledOptions(ex.content) as never,
          correctAnswer: ex.correctAnswer as never,
          explanation: ex.explanation ?? undefined,
          durationSeconds: ex.durationSeconds ?? undefined,
          sortOrder: ex.sortOrder,
          lessonId: ex.lessonId ?? undefined,
          hints: ex.hints as string[] | undefined,
        })),
        flashcards: lesson.flashcards.map((f) => ({
          id: f.id,
          wordHe: f.wordHe,
          wordHeVowels: f.wordHeVowels,
          translationRu: f.translationRu,
          partOfSpeech: f.partOfSpeech,
          exampleHe: f.exampleHe,
          exampleRu: f.exampleRu,
          progress: null,
        })),
      }}
    />
  )
}
