// TEMPORARY preview of the shared-screen pages for local design work (sign-in does not work locally). Delete before merge.
export const dynamic = "force-dynamic"

import { notFound } from "next/navigation"
import { db } from "@/server/db"
import { HEBREW_LEVELS, getLevelLabel } from "@/lib/utils"
import { withoutTeacherNotes } from "@/lib/teacher-notes"
import { withShuffledOptions } from "@/lib/shuffle"
import { listYaelTests } from "@/server/services/yael"
import { ShowLesson } from "@/components/lesson/ShowLesson"
import { ShowDiagnostic } from "@/components/diagnostic/ShowDiagnostic"
import { ShowYael } from "@/components/yael/ShowYael"

export default async function DevShow({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound()
  const { kind } = await searchParams

  if (kind === "diagnostic") {
    const rows = await db.diagnosticQuestion.findMany({
      where: { isActive: true, level: { in: [...HEBREW_LEVELS] } },
      orderBy: [{ questionNum: "asc" }, { createdAt: "asc" }],
      select: { id: true, level: true, textRu: true, textHe: true, options: true, correctAnswer: true, explanation: true },
    })
    const levels = HEBREW_LEVELS.map((l) => ({
      value: l,
      label: getLevelLabel(l, "ru"),
      questions: rows.filter((q) => q.level === l).map((q) => ({
        id: q.id, textRu: q.textRu, textHe: q.textHe, correctAnswer: q.correctAnswer, explanation: q.explanation,
        options: Array.isArray(q.options) ? (q.options as string[]) : [],
      })),
    })).filter((l) => l.questions.length > 0)
    return <ShowDiagnostic levels={levels} />
  }

  if (kind === "yael") {
    const tests = (await listYaelTests())
      .filter((t) => t.content.sections.length > 0)
      .map((t) => ({ id: t.id, title: t.title, isActive: t.isActive, content: t.content }))
    return <ShowYael tests={tests} initialTestId={null} />
  }

  const lesson = await db.lesson.findFirst({
    where: { exercises: { some: { isActive: true } }, flashcards: { some: { isActive: true } } },
    orderBy: { createdAt: "asc" },
    include: {
      exercises: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
      flashcards: { where: { isActive: true }, orderBy: { createdAt: "asc" } },
    },
  })
  if (!lesson) return <p>Нет урока</p>
  return (
    <ShowLesson
      lesson={{
        id: lesson.id, titleRu: lesson.titleRu, titleHe: lesson.titleHe ?? undefined,
        descriptionRu: lesson.descriptionRu ?? undefined, content: withoutTeacherNotes(lesson.content),
        level: lesson.level, durationMinutes: lesson.durationMinutes ?? undefined,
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
  )
}
