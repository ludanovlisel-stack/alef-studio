"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { publishLesson, archiveLesson } from "@/server/actions/lessons"
import { toast } from "sonner"
import { Globe, Archive, Eye, Loader2, Sparkles, Presentation } from "lucide-react"
import Link from "next/link"
import DeleteLessonButton from "@/components/lesson/DeleteLessonButton"

interface LessonActionsProps {
  lessonId: string
  status: string
  title: string
  /** A conversation lesson: nothing to show or publish until it is written */
  talk?: "ready" | "empty"
}

export default function LessonActions({ lessonId, status, title, talk }: LessonActionsProps) {
  const router = useRouter()
  const [loading, setLoading] = useState<string | null>(null)

  async function handlePublish() {
    setLoading("publish")
    const result = await publishLesson(lessonId)
    if (result.success) {
      toast.success("Урок опубликован")
      router.refresh()
    } else {
      toast.error(result.error ?? "Ошибка")
    }
    setLoading(null)
  }

  async function handleArchive() {
    setLoading("archive")
    const result = await archiveLesson(lessonId)
    if (result.success) {
      toast.success("Урок архивирован")
      router.push("/teacher/lessons")
    } else {
      toast.error(result.error ?? "Ошибка")
    }
    setLoading(null)
  }

  return (
    <div className="flex flex-wrap items-center gap-2 self-start">
      {!talk && <Link href={`/teacher/ai?lessonId=${lessonId}`}>
        <Button variant="outline" size="sm">
          <Sparkles className="w-4 h-4 sm:me-1.5" />
          <span className="hidden sm:inline">Переделать с ИИ</span>
        </Button>
      </Link>}

      {/* For Google Meet: the lesson in a new tab, large and without the teacher's notes */}
      {talk !== "empty" && <a href={`/show/${lessonId}`} target="_blank" rel="noopener" title="Открыть урок для показа экрана — без ваших заметок">
        <Button variant="outline" size="sm">
          <Presentation className="w-4 h-4 sm:me-1.5" />
          <span className="hidden sm:inline">Показать ученику</span>
        </Button>
      </a>}

      {!talk && <Link href={`/teacher/lessons/${lessonId}/preview`}>
        <Button variant="outline" size="sm">
          <Eye className="w-4 h-4 sm:me-1.5" />
          <span className="hidden sm:inline">Предпросмотр</span>
        </Button>
      </Link>}

      {status === "DRAFT" && talk !== "empty" && (
        <Button size="sm" onClick={handlePublish} disabled={loading === "publish"}>
          {loading === "publish" ? (
            <Loader2 className="w-4 h-4 sm:me-1.5 animate-spin" />
          ) : (
            <Globe className="w-4 h-4 sm:me-1.5" />
          )}
          <span className="hidden sm:inline">Опубликовать</span>
        </Button>
      )}

      {status !== "ARCHIVED" && (
        <Button
          variant="ghost"
          size="sm"
          onClick={handleArchive}
          disabled={loading === "archive"}
          className="text-muted-foreground"
        >
          {loading === "archive" ? (
            <Loader2 className="w-4 h-4 sm:me-1.5 animate-spin" />
          ) : (
            <Archive className="w-4 h-4 sm:me-1.5" />
          )}
          <span className="hidden sm:inline">Архив</span>
        </Button>
      )}
      <DeleteLessonButton lessonId={lessonId} title={title} afterDelete="/teacher/lessons" />
    </div>
  )
}
