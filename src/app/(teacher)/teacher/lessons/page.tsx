export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import DeleteLessonButton from "@/components/lesson/DeleteLessonButton"
import { Button } from "@/components/ui/button"
import { getLevelLabel } from "@/lib/utils"
import { Plus, CheckCircle, FileEdit, Archive, Clock } from "lucide-react"
import { LessonsSearch } from "@/components/teacher/LessonsSearch"
import { LessonMerger } from "@/components/teacher/LessonMerger"

export const metadata = { title: "Мои уроки" }

type Tab = "all" | "done" | "new" | "archive"

const TAB_LABELS: Record<Tab, string> = {
  all: "Все",
  done: "Опубликованные",
  new: "Черновики",
  archive: "Архив",
}

export default async function LessonsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; q?: string }>
}) {
  const session = await auth()
  // The page checks the role itself: a student's request must not reach its data even past the layout (audit 12.12.2026)
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const sp = await searchParams
  const tab = (sp.tab ?? "all") as Tab
  const q = sp.q ?? ""

  const statusFilter =
    tab === "done"
      ? { status: "PUBLISHED" as const }
      : tab === "new"
      ? { status: "DRAFT" as const }
      : tab === "archive"
      ? { status: "ARCHIVED" as const }
      : { status: { not: "ARCHIVED" as const } }

  const lessons = await db.lesson.findMany({
    where: {
      authorId: session.user.id,
      deletedAt: null,
      ...statusFilter,
      ...(q
        ? {
            OR: [
              { titleRu: { contains: q, mode: "insensitive" } },
              { titleHe: { contains: q, mode: "insensitive" } },
              { tags: { has: q } },
            ],
          }
        : {}),
    },
    include: {
      _count: { select: { flashcards: true } },
    },
    orderBy: { createdAt: "asc" },
  })

  const allCount = await db.lesson.count({
    where: { authorId: session.user.id, deletedAt: null, status: { not: "ARCHIVED" } },
  })

  const allLessonsForMerger = await db.lesson.findMany({
    where: { authorId: session.user.id, deletedAt: null, status: { not: "ARCHIVED" } },
    select: { id: true, titleRu: true, level: true, status: true },
    orderBy: { createdAt: "asc" },
  })

  return (
    <div className="p-5 max-w-2xl mx-auto space-y-5 pb-10">
      {/* Header */}
      <div className="pt-1 flex flex-wrap items-center justify-between gap-y-3 gap-3">
        <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Мои уроки</h1>
        <div className="flex flex-wrap items-center gap-2">
          <LessonMerger lessons={allLessonsForMerger} />
          <Button asChild className="bg-gray-900 hover:bg-gray-800 text-white rounded-card font-semibold" size="sm">
            <Link href="/teacher/lessons/new">
              <Plus className="h-4 w-4" />
              Новый урок
            </Link>
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-muted rounded-card">
        {(["all", "done", "new", "archive"] as Tab[]).map((t) => (
          <Link
            key={t}
            href={`/teacher/lessons?tab=${t}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            className={`flex-1 text-center text-small font-medium py-1.5 rounded-chip transition-all ${
              tab === t
                ? "lx-btn-sand"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {TAB_LABELS[t]}
          </Link>
        ))}
      </div>

      {/* Search */}
      <LessonsSearch defaultValue={q} tab={tab} />

      {/* Lesson list */}
      {lessons.length === 0 ? (
        <div className="text-center py-16 bg-white border rounded-card">
          <p className="text-muted-foreground text-small">
            {q ? "Уроки не найдены" : tab === "archive" ? "Нет архивных уроков" : "Нет уроков"}
          </p>
          {tab === "all" && !q && (
            <Button asChild className="mt-4 bg-gray-900 hover:bg-gray-800 text-white rounded-card" size="sm">
              <Link href="/teacher/lessons/new">
                <Plus className="h-4 w-4" />
                Создать первый урок
              </Link>
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {lessons.map((lesson, idx) => {
            const num = String(idx + 1).padStart(2, "0")
            const isPublished = lesson.status === "PUBLISHED"
            const isDraft = lesson.status === "DRAFT"
            const isArchived = lesson.status === "ARCHIVED"

            return (
              <div key={lesson.id} className="flex items-center gap-1 bg-white border rounded-card hover:shadow-sm transition-all pr-2">
              <Link
                href={`/teacher/lessons/${lesson.id}`}
                className="flex flex-1 min-w-0 items-center gap-3 p-4 group"
              >
                {/* Number */}
                <span className="text-small font-bold text-muted-foreground/50 w-7 shrink-0 tabular-nums">
                  {num}
                </span>

                {/* Status icon */}
                <div className="shrink-0">
                  {isPublished && <CheckCircle className="h-4 w-4 text-emerald-500" />}
                  {isDraft && <FileEdit className="h-4 w-4 text-amber-400" />}
                  {isArchived && <Archive className="h-4 w-4 text-muted-foreground/40" />}
                  <span className="sr-only sm:hidden">{isPublished ? "Пройден" : isArchived ? "Архив" : "Черновик"}</span>
                </div>

                {/* Title */}
                <div className="flex-1 min-w-0">
                  <p className="text-small font-medium line-clamp-2 sm:truncate group-hover:text-violet-600 transition-colors">
                    {lesson.titleRu}
                  </p>
                  {lesson.titleHe && (
                    <p className="text-xs text-muted-foreground hebrew-text truncate" dir="rtl">
                      {lesson.titleHe}
                    </p>
                  )}
                </div>

                {/* Duration */}
                {lesson.durationMinutes && (
                  <span className="text-label text-muted-foreground shrink-0 items-center gap-1 hidden sm:flex">
                    <Clock className="h-3 w-3" />
                    {lesson.durationMinutes} мин
                  </span>
                )}

                {/* Badge */}
                <span
                  className={`hidden sm:inline-block text-label font-semibold rounded-full px-2.5 py-0.5 shrink-0 ${
                    isPublished
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-100"
                      : isArchived
                      ? "bg-gray-100 text-gray-500"
                      : "bg-amber-50 text-amber-700 border border-amber-100"
                  }`}
                >
                  {isPublished ? "✓ Опубликован" : isArchived ? "Архив" : "Черновик"}
                </span>
              </Link>
              {isArchived && <DeleteLessonButton lessonId={lesson.id} title={lesson.titleRu} compact />}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
