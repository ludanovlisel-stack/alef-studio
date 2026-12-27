export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { studentLessonAccess } from "@/server/services/lesson-access"
import { FlashcardStudyClient } from "@/components/student/FlashcardStudyClient"
import { OwnWordsPanel } from "@/components/student/OwnWordsPanel"
import { studentCards } from "@/server/services/own-words"
import { OWN_TAG } from "@/lib/own-words"
import Link from "next/link"
import { BookOpen, CreditCard } from "lucide-react"

export const metadata = { title: "Личный словарь" }

export default async function StudentFlashcardsPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const student = await db.studentProfile.findUnique({ where: { userId: session.user.id } })
  if (!student) redirect("/student/setup")

  const now = new Date()

  // Cards of the lessons already open to the student (a lesson that opens later keeps its words until then)
  // and the words the student saved
  const lessonIds = [...(await studentLessonAccess(student.id)).open]

  const flashcards = await db.flashcard.findMany({
    where: studentCards(student.id, lessonIds),
    include: {
      progress: { where: { studentId: student.id }, take: 1 },
    },
    orderBy: { createdAt: "asc" },
  })

  if (flashcards.length === 0) {
    return (
      <div className="mx-auto max-w-2xl p-5 sm:p-7">
        <div className="mb-6">
          <h1 className="text-h2 text-lx-text sm:text-h1">Личный словарь</h1>
          <p className="mt-1 text-small text-lx-muted">Флеш-карточки для запоминания слов</p>
        </div>
        <div className="text-center py-20">
          <CreditCard className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-40" />
          <p className="text-muted-foreground mb-3">Карточки появятся после прохождения уроков</p>
          <Link href="/student/courses" className="text-small text-primary hover:underline inline-flex items-center gap-1">
            <BookOpen className="w-4 h-4" /> Перейти к курсам
          </Link>
        </div>
        <OwnWordsPanel words={[]} />
      </div>
    )
  }

  const ownWords = flashcards
    .filter((f) => !f.lessonId && f.tags.includes(OWN_TAG))
    .reverse()
    .map((f) => {
      const due = f.progress[0]?.dueDate
      return {
        id: f.id, he: f.wordHe, ru: f.translationRu,
        when: !due || due <= now ? "повторить" : `повтор ${due.toLocaleDateString("ru-RU", { day: "numeric", month: "short", timeZone: "Asia/Jerusalem" })}`,
      }
    })

  // Categorize cards
  const dueCards = flashcards.filter((f) => f.progress.length > 0 && f.progress[0].dueDate <= now)
  const newCards = flashcards.filter((f) => f.progress.length === 0)
  const learnedCards = flashcards.filter((f) => f.progress.length > 0 && f.progress[0].dueDate > now)

  const studyQueue = [
    ...dueCards.map((f) => ({ ...f, progress: f.progress[0] ?? null })),
    ...newCards.slice(0, Math.max(5, 10 - dueCards.length)).map((f) => ({ ...f, progress: null })),
  ]

  return (
    <div className="mx-auto max-w-2xl p-5 sm:p-7">
      <div className="mb-6">
        <h1 className="text-h2 text-lx-text sm:text-h1">Личный словарь</h1>
        <p className="mt-1 text-small text-lx-muted">Флеш-карточки для запоминания слов</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="lx-glass p-4 text-center">
          <div className="font-display text-h2 leading-none text-lx-coral">{dueCards.length}</div>
          <div className="mt-1.5 text-label text-lx-muted">Повторить</div>
        </div>
        <div className="lx-glass p-4 text-center">
          <div className="font-display text-h2 leading-none text-lx-sand">{newCards.length}</div>
          <div className="mt-1.5 text-label text-lx-muted">Новых</div>
        </div>
        <div className="lx-glass p-4 text-center">
          <div className="font-display text-h2 leading-none text-lx-glow">{learnedCards.length}</div>
          <div className="mt-1.5 text-label text-lx-muted">Выучено</div>
        </div>
      </div>

      {studyQueue.length > 0 ? (
        // A word added or deleted below changes the set of cards at once
        <FlashcardStudyClient key={ownWords.map((w) => w.id).join()} cards={studyQueue} />
      ) : (
        <div className="lx-glass lx-rim py-16 text-center">
          <div className="text-h2 mb-3">🎉</div>
          <p className="mb-1 font-display text-h3 text-lx-text">На сегодня всё готово!</p>
          <p className="text-small text-muted-foreground">Следующее повторение запланировано автоматически</p>
        </div>
      )}

      <OwnWordsPanel words={ownWords} />

      {/* All cards list */}
      {learnedCards.length > 0 && (
        <div className="mt-8">
          <h2 className="mb-3 text-title text-lx-text">Все слова ({flashcards.length})</h2>
          <div className="space-y-2">
            {flashcards.map((f) => {
              const prog = f.progress[0]
              return (
                <div key={f.id} className="flex items-center gap-3 rounded-card border border-lx-cream/10 bg-[rgb(var(--lx-tint,8_52_55)/0.7)] px-4 py-3">
                  <span className="hebrew-text w-24 flex-shrink-0 text-right text-xl text-lx-text" dir="rtl">
                    {f.wordHe}
                  </span>
                  <span className="text-small text-foreground flex-1">{f.translationRu}</span>
                  {prog && (
                    <span className="text-label text-muted-foreground">
                      {prog.dueDate <= now ? "⏰" : `+${prog.interval}д`}
                    </span>
                  )}
                  {!prog && <span className="text-label text-muted-foreground">новое</span>}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
