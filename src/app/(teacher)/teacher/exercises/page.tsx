export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { isDemoTeacherUser } from "@/server/services/demo"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { getLevelLabel } from "@/lib/utils"
import { EXERCISE_TYPE_LABELS } from "@/types/exercise"
import type { ExerciseType } from "@/types/exercise"
import { Plus, BookOpen } from "lucide-react"

export default async function ExercisesPage() {
  const session = await auth()
  // The page checks the role itself: a student's request must not reach its data even past the layout (audit 12.12.2026)
  if (session?.user?.role !== "TEACHER") redirect("/login")

  // The test cabinet lists its own lessons' exercises and the shared practice tasks only
  const demo = await isDemoTeacherUser(session.user.id)
  const exercises = await db.exercise.findMany({
    where: { isActive: true, ...(demo ? { OR: [{ lessonId: null }, { lesson: { authorId: session.user.id } }] } : {}) },
    orderBy: { createdAt: "desc" },
    take: 100,
  })

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-3 mb-6">
        <div>
          <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Упражнения</h1>
          <p className="text-muted-foreground text-small mt-1">{exercises.length} упражнений</p>
        </div>
        <Link href="/teacher/exercises/new">
          <Button>
            <Plus className="w-4 h-4 me-2" />
            Добавить упражнение
          </Button>
        </Link>
      </div>

      {exercises.length === 0 ? (
        <div className="text-center py-20">
          <BookOpen className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-40" />
          <h2 className="text-lead font-medium text-foreground mb-2">Нет упражнений</h2>
          <p className="text-muted-foreground mb-6">Создайте упражнение для уроков</p>
          <Link href="/teacher/exercises/new">
            <Button>
              <Plus className="w-4 h-4 me-2" />
              Создать упражнение
            </Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-2">
          {exercises.map((ex) => (
            <div
              key={ex.id}
              className="flex items-center gap-4 p-4 bg-card border border-border rounded-chip hover:border-primary/40 transition-colors"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant="outline" className="text-label">
                    {EXERCISE_TYPE_LABELS[ex.type as ExerciseType] ?? ex.type}
                  </Badge>
                  <Badge variant="secondary" className="text-label">
                    {getLevelLabel(ex.level, "ru")}
                  </Badge>
                  {ex.lessonId && (
                    <span className="text-label text-muted-foreground">· привязан к уроку</span>
                  )}
                </div>
                <p className="font-medium text-foreground text-small truncate">
                  {ex.titleRu ?? "Без названия"}
                </p>
                {ex.instructions && (
                  <p className="text-label text-muted-foreground line-clamp-1 mt-0.5">{ex.instructions}</p>
                )}
              </div>
              <Link href={`/teacher/exercises/${ex.id}`}>
                <Button size="sm" variant="outline">
                  Редактировать
                </Button>
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
