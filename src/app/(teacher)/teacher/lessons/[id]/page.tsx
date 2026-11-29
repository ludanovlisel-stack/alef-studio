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

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function LessonEditorPage({ params }: PageProps) {
  const { id } = await params
  const session = await auth()
  if (!session?.user) redirect("/login")

  const lesson = await db.lesson.findFirst({
    where: { id, authorId: session.user.id, deletedAt: null },
  })

  if (!lesson) notFound()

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
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between mb-5 gap-4">
        <div className="flex-1 min-w-0">
          <Link href="/teacher/lessons">
            <Button variant="ghost" size="sm" className="mb-2 -ml-2">
              <ArrowLeft className="w-4 h-4 mr-2" />
              К урокам
            </Button>
          </Link>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-bold text-foreground">{lesson.titleRu}</h1>
            <span
              className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                statusColors[lesson.status] ?? statusColors.DRAFT
              }`}
            >
              {statusLabels[lesson.status] ?? "Черновик"}
            </span>
            <Badge variant="outline" className="text-xs">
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
        />
      </div>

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
    </div>
  )
}
