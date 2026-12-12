export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect, notFound } from "next/navigation"
import { db } from "@/server/db"
import LessonEditor from "@/components/lesson/LessonEditor"
import { getLevelLabel } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { ArrowLeft, Clock } from "lucide-react"

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function LessonPreviewPage({ params }: PageProps) {
  const { id } = await params
  const session = await auth()
  // The page checks the role itself: a student's request must not reach its data even past the layout (audit 12.12.2026)
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const lesson = await db.lesson.findFirst({
    where: { id, authorId: session.user.id, deletedAt: null },
  })

  if (!lesson) notFound()

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-5">
        <Link href={`/teacher/lessons/${lesson.id}`}>
          <Button variant="ghost" size="sm" className="mb-3 -ml-2">
            <ArrowLeft className="w-4 h-4 mr-2 rtl:-scale-x-100" />
            Вернуться к редактору
          </Button>
        </Link>

        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-label font-medium px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                Предпросмотр
              </span>
              <Badge variant="outline" className="text-label">
                {getLevelLabel(lesson.level, "ru")}
              </Badge>
            </div>
            <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">{lesson.titleRu}</h1>
            {lesson.titleHe && (
              <p className="text-muted-foreground text-lg hebrew-text mt-1" dir="rtl">
                {lesson.titleHe}
              </p>
            )}
            {lesson.descriptionRu && (
              <p className="text-muted-foreground mt-2">{lesson.descriptionRu}</p>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-muted-foreground text-small">
            <Clock className="w-4 h-4" />
            <span>{lesson.durationMinutes} мин</span>
          </div>
        </div>

        {lesson.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {lesson.tags.map((tag) => (
              <Badge key={tag} variant="secondary" className="text-label">
                {tag}
              </Badge>
            ))}
          </div>
        )}
      </div>

      <LessonEditor
        lessonId={lesson.id}
        initialContent={lesson.content as object | null}
        lessonTitle={lesson.titleRu}
        lessonLevel={lesson.level}
        durationMinutes={lesson.durationMinutes}
        tags={lesson.tags}
        titleHe={lesson.titleHe}
        descriptionRu={lesson.descriptionRu}
        readOnly
      />
    </div>
  )
}
