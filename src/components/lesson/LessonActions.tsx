"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { publishLesson, archiveLesson } from "@/server/actions/lessons"
import { toast } from "sonner"
import { Globe, Archive, Eye, Loader2 } from "lucide-react"
import Link from "next/link"

interface LessonActionsProps {
  lessonId: string
  status: string
}

export default function LessonActions({ lessonId, status }: LessonActionsProps) {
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
    <div className="flex items-center gap-2 shrink-0 self-start">
      <Link href={`/teacher/lessons/${lessonId}/preview`}>
        <Button variant="outline" size="sm">
          <Eye className="w-4 h-4 sm:mr-1.5" />
          <span className="hidden sm:inline">Предпросмотр</span>
        </Button>
      </Link>

      {status === "DRAFT" && (
        <Button size="sm" onClick={handlePublish} disabled={loading === "publish"}>
          {loading === "publish" ? (
            <Loader2 className="w-4 h-4 sm:mr-1.5 animate-spin" />
          ) : (
            <Globe className="w-4 h-4 sm:mr-1.5" />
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
            <Loader2 className="w-4 h-4 sm:mr-1.5 animate-spin" />
          ) : (
            <Archive className="w-4 h-4 sm:mr-1.5" />
          )}
          <span className="hidden sm:inline">Архив</span>
        </Button>
      )}
    </div>
  )
}
