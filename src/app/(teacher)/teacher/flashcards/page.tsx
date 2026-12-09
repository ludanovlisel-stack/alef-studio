export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { getLevelLabel } from "@/lib/utils"
import { CreditCard, BookOpen, ChevronRight } from "lucide-react"

export default async function TeacherFlashcardsPage() {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")

  // Get all flashcards grouped by lesson, for lessons authored by this teacher
  const lessons = await db.lesson.findMany({
    where: { authorId: session.user.id, deletedAt: null },
    include: {
      flashcards: { where: { isActive: true }, select: { id: true } },
    },
    orderBy: { updatedAt: "desc" },
  })

  const lessonsWithCards = lessons.filter((l) => l.flashcards.length > 0)
  const totalCards = lessonsWithCards.reduce((sum, l) => sum + l.flashcards.length, 0)

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Словарные карточки</h1>
        <p className="text-small text-muted-foreground mt-1">
          {totalCards} карточек в {lessonsWithCards.length} уроках
        </p>
      </div>

      {lessonsWithCards.length === 0 ? (
        <div className="text-center py-20">
          <CreditCard className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-40" />
          <h2 className="text-lead font-medium text-foreground mb-2">Нет карточек</h2>
          <p className="text-muted-foreground mb-6">
            Создайте карточки в редакторе урока или с помощью ИИ-помощника
          </p>
          <div className="flex gap-3 justify-center">
            <Link href="/teacher/lessons" className="text-small text-primary hover:underline">
              Перейти к урокам
            </Link>
            <span className="text-muted-foreground">·</span>
            <Link href="/teacher/ai" className="text-small text-primary hover:underline">
              ИИ-помощник
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {lessonsWithCards.map((lesson) => (
            <Link key={lesson.id} href={`/teacher/lessons/${lesson.id}`}>
              <div className="flex items-center gap-4 p-4 bg-card border border-border rounded-card hover:border-primary/40 hover:shadow-sm transition-all group">
                <div className="w-10 h-10 rounded-card bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center shrink-0">
                  <CreditCard className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <Badge variant="outline" className="text-label">
                      {getLevelLabel(lesson.level, "ru")}
                    </Badge>
                    <span
                      className={`text-label font-medium px-2 py-0.5 rounded-full ${
                        lesson.status === "PUBLISHED"
                          ? "bg-green-100 text-green-800"
                          : "bg-yellow-100 text-yellow-800"
                      }`}
                    >
                      {lesson.status === "PUBLISHED" ? "Опубликован" : "Черновик"}
                    </span>
                  </div>
                  <p className="font-medium text-foreground leading-tight">{lesson.titleRu}</p>
                </div>
                <div className="flex items-center gap-2 text-small text-muted-foreground shrink-0">
                  <CreditCard className="w-4 h-4" />
                  <span>{lesson.flashcards.length} карточек</span>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors rtl:-scale-x-100" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
