export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { getLevelLabel } from "@/lib/utils"
import { Plus, BookOpen, Clock, Edit3, Eye, Archive } from "lucide-react"

const statusLabel: Record<string, { label: string; className: string }> = {
  DRAFT: { label: "Черновик", className: "bg-yellow-100 text-yellow-800" },
  PUBLISHED: { label: "Опубликован", className: "bg-green-100 text-green-800" },
  ARCHIVED: { label: "Архив", className: "bg-gray-100 text-gray-600" },
}

export default async function LessonsPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const lessons = await db.lesson.findMany({
    where: {
      authorId: session.user.id,
      deletedAt: null,
      status: { not: "ARCHIVED" },
    },
    orderBy: { updatedAt: "desc" },
  })

  const draftCount = lessons.filter((l) => l.status === "DRAFT").length
  const publishedCount = lessons.filter((l) => l.status === "PUBLISHED").length

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Уроки</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {draftCount} черновик{draftCount !== 1 ? "а" : ""} · {publishedCount} опубликовано
          </p>
        </div>
        <Link href="/teacher/lessons/new">
          <Button>
            <Plus className="w-4 h-4 mr-2" />
            Создать урок
          </Button>
        </Link>
      </div>

      {lessons.length === 0 ? (
        <div className="text-center py-20">
          <BookOpen className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-40" />
          <h2 className="text-lg font-medium text-foreground mb-2">Нет уроков</h2>
          <p className="text-muted-foreground mb-6">Создайте первый урок, чтобы начать работу</p>
          <Link href="/teacher/lessons/new">
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Создать урок
            </Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {lessons.map((lesson) => {
            const st = statusLabel[lesson.status] ?? statusLabel.DRAFT
            return (
              <div
                key={lesson.id}
                className="flex items-center gap-4 p-4 bg-card border border-border rounded-lg hover:border-primary/40 transition-colors group"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${st.className}`}>
                      {st.label}
                    </span>
                    <Badge variant="outline" className="text-xs">
                      {getLevelLabel(lesson.level, "ru")}
                    </Badge>
                    {lesson.tags.slice(0, 3).map((tag) => (
                      <Badge key={tag} variant="secondary" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                  <h3 className="font-medium text-foreground truncate">{lesson.titleRu}</h3>
                  {lesson.titleHe && (
                    <p className="text-sm text-muted-foreground hebrew-text" dir="rtl">
                      {lesson.titleHe}
                    </p>
                  )}
                  {lesson.descriptionRu && (
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-1">{lesson.descriptionRu}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground shrink-0">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{lesson.durationMinutes} мин</span>
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Link href={`/teacher/lessons/${lesson.id}/preview`}>
                    <Button size="icon" variant="ghost" title="Предпросмотр">
                      <Eye className="w-4 h-4" />
                    </Button>
                  </Link>
                  <Link href={`/teacher/lessons/${lesson.id}`}>
                    <Button size="icon" variant="ghost" title="Редактировать">
                      <Edit3 className="w-4 h-4" />
                    </Button>
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
