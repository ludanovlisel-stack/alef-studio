// TEMPORARY preview of the lesson page for local design work (sign-in does not work locally). Delete before merge.
export const dynamic = "force-dynamic"

import { notFound } from "next/navigation"
import { db } from "@/server/db"
import { AppShell } from "@/components/layout/AppShell"
import StudentLessonView from "@/components/student/StudentLessonView"
import { withShuffledOptions } from "@/lib/shuffle"
import { withoutTeacherNotes } from "@/lib/teacher-notes"

export default async function DevLesson({ searchParams }: { searchParams: Promise<{ id?: string; block?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound()
  const { id, block } = await searchParams
  const lesson = await db.lesson.findFirst({
    where: id ? { id } : { exercises: { some: { isActive: true } }, flashcards: { some: { isActive: true } } },
    orderBy: { createdAt: "asc" },
    include: {
      exercises: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
      flashcards: { where: { isActive: true }, orderBy: { createdAt: "asc" } },
    },
  })
  if (!lesson) return <p>Нет урока</p>
  return (
    <AppShell role="student" displayName="Демо Ученик" layout="bento" focus>
      <StudentLessonView
        isPreview
        initialBlock={block === "exercises" || block === "flashcards" ? block : undefined}
        lesson={{
          id: lesson.id,
          titleRu: lesson.titleRu,
          titleHe: lesson.titleHe ?? undefined,
          descriptionRu: lesson.descriptionRu ?? undefined,
          content: withoutTeacherNotes(lesson.content),
          level: lesson.level,
          durationMinutes: lesson.durationMinutes ?? undefined,
          exercises: lesson.exercises.map((ex) => ({
            id: ex.id, type: ex.type, level: ex.level, titleRu: ex.titleRu ?? undefined,
            instructions: ex.instructions ?? undefined, content: withShuffledOptions(ex.content) as never,
            correctAnswer: ex.correctAnswer as never, explanation: ex.explanation ?? undefined,
            durationSeconds: ex.durationSeconds ?? undefined, sortOrder: ex.sortOrder,
            lessonId: ex.lessonId ?? undefined, hints: ex.hints as string[] | undefined,
          })),
          flashcards: lesson.flashcards.map((f) => ({
            id: f.id, wordHe: f.wordHe, wordHeVowels: f.wordHeVowels, translationRu: f.translationRu,
            partOfSpeech: f.partOfSpeech, exampleHe: f.exampleHe, exampleRu: f.exampleRu, progress: null,
          })),
        }}
      />
    </AppShell>
  )
}
