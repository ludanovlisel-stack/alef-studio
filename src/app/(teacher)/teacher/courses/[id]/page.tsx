export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect, notFound } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { getLevelLabel } from "@/lib/utils"
import { ArrowLeft, BookOpen, Plus, Users } from "lucide-react"
import CourseEditor from "@/components/course/CourseEditor"
import { CourseGenStatus } from "@/components/teacher/CourseGenStatus"
import { courseGenProgress, olderThan } from "@/server/services/lesson-builder"

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function CourseEditorPage({ params }: PageProps) {
  const { id } = await params
  const session = await auth()
  // The page checks the role itself: a student's request must not reach its data even past the layout (audit 12.12.2026)
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const [course, allLessons] = await Promise.all([
    db.course.findUnique({
      where: { id, deletedAt: null },
      include: {
        lessons: {
          include: {
            lesson: {
              select: { id: true, titleRu: true, titleHe: true, level: true, status: true, durationMinutes: true, metadata: true, updatedAt: true },
            },
          },
          orderBy: { position: "asc" },
        },
        _count: { select: { enrollments: true } },
      },
    }),
    db.lesson.findMany({
      // Drafts can go into a course too; students only see published lessons
      where: { authorId: session.user.id, deletedAt: null, status: { not: "ARCHIVED" } },
      select: { id: true, titleRu: true, level: true, status: true },
      orderBy: { updatedAt: "desc" },
    }),
  ])

  if (!course) notFound()

  const courseLessonIds = new Set(course.lessons.map((lp) => lp.lessonId))
  const availableLessons = allLessons.filter((l) => !courseLessonIds.has(l.id))
  const gen = courseGenProgress(course.lessons.map((lp) => lp.lesson))
  // Nothing has moved for 10 minutes while lessons still wait: the chain probably stopped
  const lastChange = Math.max(...course.lessons.map((lp) => lp.lesson.updatedAt.getTime()), 0)
  const stalled = gen.waiting > 0 && olderThan(lastChange, 10 * 60_000)

  return (
    <div className="p-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between mb-6 gap-4">
        <div className="flex-1 min-w-0">
          <Link href="/teacher/course-list">
            <Button variant="ghost" size="sm" className="-ml-2 mb-2">
              <ArrowLeft className="w-4 h-4 mr-2 rtl:-scale-x-100" />
              К курсам
            </Button>
          </Link>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">{course.titleRu}</h1>
            <span
              className={`text-label font-medium px-2 py-0.5 rounded-full ${
                course.isPublished ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"
              }`}
            >
              {course.isPublished ? "Опубликован" : "Черновик"}
            </span>
            <Badge variant="outline" className="text-label">
              {getLevelLabel(course.level, "ru")}
            </Badge>
          </div>
          {course.titleHe && (
            <p className="text-sm text-muted-foreground hebrew-text mt-1" dir="rtl">{course.titleHe}</p>
          )}
        </div>

        <div className="flex items-center gap-2 text-small text-muted-foreground shrink-0 mt-8">
          <Users className="w-4 h-4" />
          <span>{course._count.enrollments} учеников</span>
        </div>
      </div>

      <CourseGenStatus courseId={course.id} {...gen} stalled={stalled} />

      <CourseEditor
        course={{
          id: course.id,
          titleRu: course.titleRu,
          titleHe: course.titleHe ?? "",
          descriptionRu: course.descriptionRu ?? "",
          level: course.level,
          isPublished: course.isPublished,
        }}
        courseLessons={course.lessons.map((lp) => ({
          id: lp.id,
          position: lp.position,
          lesson: { id: lp.lesson.id, titleRu: lp.lesson.titleRu, titleHe: lp.lesson.titleHe, level: lp.lesson.level, status: lp.lesson.status, durationMinutes: lp.lesson.durationMinutes },
        }))}
        availableLessons={availableLessons}
      />
    </div>
  )
}
