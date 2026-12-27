export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect, notFound } from "next/navigation"
import { db } from "@/server/db"
import LessonEditor from "@/components/lesson/LessonEditor"
import { getLevelLabel } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { publishLesson, archiveLesson } from "@/server/actions/lessons"
import Link from "next/link"
import { ArrowLeft, Eye, Globe, Archive } from "lucide-react"
import LessonActions from "@/components/lesson/LessonActions"
import LessonExercisesList from "@/components/lesson/LessonExercisesList"
import LessonFlashcardsList from "@/components/lesson/LessonFlashcardsList"
import { ProofreadPanel } from "@/components/teacher/ProofreadPanel"
import { TalkEditor } from "@/components/lesson/TalkEditor"
import { TalkAnswers } from "@/components/lesson/TalkAnswers"
import { talkOf, talkPlanOf } from "@/lib/talk"
import { talkAnswersOfLesson } from "@/server/services/talk"

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function LessonEditorPage({ params }: PageProps) {
  const { id } = await params
  const session = await auth()
  // The page checks the role itself: a student's request must not reach its data even past the layout (audit 12.12.2026)
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const [lesson, exercises, flashcards] = await Promise.all([
    db.lesson.findFirst({ where: { id, authorId: session.user.id, deletedAt: null } }),
    db.exercise.findMany({
      where: { lessonId: id, isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { id: true, type: true, level: true, titleRu: true, instructions: true, sortOrder: true },
    }),
    db.flashcard.findMany({
      where: { lessonId: id, isActive: true },
      orderBy: { createdAt: "asc" },
      select: { id: true, wordHe: true, wordHeVowels: true, translationRu: true, partOfSpeech: true, exampleHe: true, exampleRu: true },
    }),
  ])

  if (!lesson) notFound()

  // A conversation lesson has its own editor in place of the text and the exercises
  const talk = talkOf(lesson.metadata)
  const talkPlan = talkPlanOf(lesson.metadata)
  const isTalk = !!(talk || talkPlan)
  const answers = isTalk ? await talkAnswersOfLesson(lesson.id, session.user.id) : []

  const statusColors = {
    DRAFT: "bg-yellow-100 text-yellow-800",
    PUBLISHED: "bg-green-100 text-green-800",
    ARCHIVED: "bg-gray-100 text-gray-600",
  }

  const statusLabels = {
    DRAFT: "Черновик",
    PUBLISHED: "Опубликован",
    ARCHIVED: "Архив",
  }

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-5 flex flex-col gap-3">
        <div className="flex-1 min-w-0">
          <Link href="/teacher/lessons">
            <Button variant="ghost" size="sm" className="mb-2 -ml-2">
              <ArrowLeft className="w-4 h-4 mr-2 rtl:-scale-x-100" />
              К урокам
            </Button>
          </Link>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">{lesson.titleRu}</h1>
            <span
              className={`text-label font-medium px-2 py-0.5 rounded-full ${
                statusColors[lesson.status] ?? statusColors.DRAFT
              }`}
            >
              {statusLabels[lesson.status] ?? "Черновик"}
            </span>
            <Badge variant="outline" className="text-label">
              {getLevelLabel(lesson.level, "ru")}
            </Badge>
          </div>
          {lesson.titleHe && (
            <p className="text-muted-foreground text-sm hebrew-text mt-1" dir="rtl">
              {lesson.titleHe}
            </p>
          )}
        </div>

        <LessonActions
          lessonId={lesson.id}
          status={lesson.status}
          title={lesson.titleRu}
          talk={isTalk ? (talk ? "ready" : "empty") : undefined}
        />
      </div>

      {isTalk ? (
        <div className="mb-8 space-y-6">
          <TalkAnswers rows={answers} />
          <TalkEditor lessonId={lesson.id} talk={talk} plan={talkPlan} words={flashcards.map((f) => f.wordHeVowels || f.wordHe)} />
        </div>
      ) : (<>
      {/* Hebrew check: the AI lists mistakes, the teacher fixes them with a click */}
      <div className="mb-5"><ProofreadPanel lessonId={lesson.id} /></div>

      {/* Editor */}
      <LessonEditor
        lessonId={lesson.id}
        initialContent={lesson.content as object | null}
        lessonTitle={lesson.titleRu}
        lessonLevel={lesson.level}
        durationMinutes={lesson.durationMinutes}
        tags={lesson.tags}
        titleHe={lesson.titleHe}
        descriptionRu={lesson.descriptionRu}
      />

      {/* Exercises */}
      <LessonExercisesList
        lessonId={lesson.id}
        initialExercises={exercises.map((e) => ({ ...e, type: e.type as import("@/types/exercise").ExerciseType }))}
      />
      </>)}

      {/* Flashcards */}
      <LessonFlashcardsList
        lessonId={lesson.id}
        initialFlashcards={flashcards}
      />
    </div>
  )
}
