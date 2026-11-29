export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { FlashcardStudyClient } from "@/components/student/FlashcardStudyClient"
import Link from "next/link"
import { BookOpen, CreditCard } from "lucide-react"

export const metadata = { title: "Личный словарь" }

export default async function StudentFlashcardsPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const student = await db.studentProfile.findUnique({ where: { userId: session.user.id } })
  if (!student) redirect("/student/setup")

  const now = new Date()

  // All flashcards from published courses
  const courseLessons = await db.lessonCoursePosition.findMany({
    where: { course: { isPublished: true } },
    select: { lessonId: true },
  })
  const lessonIds = [...new Set(courseLessons.map((lp) => lp.lessonId))]

  const flashcards = await db.flashcard.findMany({
    where: { lessonId: { in: lessonIds }, isActive: true },
    include: {
      progress: { where: { studentId: student.id }, take: 1 },
    },
    orderBy: { createdAt: "asc" },
  })

  if (flashcards.length === 0) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">Личный словарь</h1>
          <p className="text-muted-foreground text-sm mt-1">Флеш-карточки для запоминания слов</p>
        </div>
        <div className="text-center py-20">
          <CreditCard className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-40" />
          <p className="text-muted-foreground mb-3">Карточки появятся после прохождения уроков</p>
          <Link href="/student/courses" className="text-sm text-primary hover:underline inline-flex items-center gap-1">
            <BookOpen className="w-4 h-4" /> Перейти к курсам
          </Link>
        </div>
      </div>
    )
  }

  // Categorize cards
  const reviewedIds = new Set(flashcards.filter((f) => f.progress.length > 0).map((f) => f.id))
  const dueCards = flashcards.filter((f) => f.progress.length > 0 && f.progress[0].dueDate <= now)
  const newCards = flashcards.filter((f) => f.progress.length === 0)
  const learnedCards = flashcards.filter((f) => f.progress.length > 0 && f.progress[0].dueDate > now)

  const studyQueue = [
    ...dueCards.map((f) => ({ ...f, progress: f.progress[0] ?? null })),
    ...newCards.slice(0, Math.max(5, 10 - dueCards.length)).map((f) => ({ ...f, progress: null })),
  ]

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Личный словарь</h1>
        <p className="text-muted-foreground text-sm mt-1">Флеш-карточки для запоминания слов</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="bg-card border rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-orange-500">{dueCards.length}</div>
          <div className="text-xs text-muted-foreground mt-1">Повторить</div>
        </div>
        <div className="bg-card border rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-primary">{newCards.length}</div>
          <div className="text-xs text-muted-foreground mt-1">Новых</div>
        </div>
        <div className="bg-card border rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-green-500">{learnedCards.length}</div>
          <div className="text-xs text-muted-foreground mt-1">Выучено</div>
        </div>
      </div>

      {studyQueue.length > 0 ? (
        <FlashcardStudyClient cards={studyQueue} />
      ) : (
        <div className="text-center py-16 bg-card border rounded-xl">
          <div className="text-4xl mb-3">🎉</div>
          <p className="font-semibold text-foreground mb-1">На сегодня всё готово!</p>
          <p className="text-sm text-muted-foreground">Следующее повторение запланировано автоматически</p>
        </div>
      )}

      {/* All cards list */}
      {learnedCards.length > 0 && (
        <div className="mt-8">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Все слова ({flashcards.length})</h2>
          <div className="space-y-2">
            {flashcards.map((f) => {
              const prog = f.progress[0]
              return (
                <div key={f.id} className="flex items-center gap-3 px-4 py-3 bg-card border rounded-lg">
                  <span className="text-lg font-medium hebrew-text flex-shrink-0 w-20 text-right" dir="rtl">
                    {f.wordHe}
                  </span>
                  <span className="text-sm text-foreground flex-1">{f.translationRu}</span>
                  {prog && (
                    <span className="text-xs text-muted-foreground">
                      {prog.dueDate <= now ? "⏰" : `+${prog.interval}д`}
                    </span>
                  )}
                  {!prog && <span className="text-xs text-muted-foreground">новое</span>}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
