export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { getLevelLabel } from "@/lib/utils"
import { BookOpen, CheckCircle2, Clock, ChevronLeft, ChevronRight, Lock } from "lucide-react"

interface Props { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const course = await db.course.findUnique({ where: { slug } })
  return { title: course?.titleRu ?? "Курс" }
}

export default async function CourseDetailPage({ params }: Props) {
  const { slug } = await params

  const session = await auth()
  if (!session?.user) redirect("/login")

  const student = await db.studentProfile.findUnique({ where: { userId: session.user.id } })
  if (!student) redirect("/student/setup")

  const course = await db.course.findUnique({
    where: { slug, isPublished: true, deletedAt: null },
    include: {
      lessons: {
        include: { lesson: true },
        orderBy: { position: "asc" },
      },
    },
  })

  if (!course) redirect("/student/courses")

  // Find completed lesson attempts for this student
  const lessonIds = course.lessons.map((lp) => lp.lessonId)
  const assignments = await db.lessonAssignment.findMany({
    where: { lessonId: { in: lessonIds }, studentId: student.id },
    select: { lessonId: true, status: true },
  })
  const completedLessonIds = new Set(
    assignments.filter((a) => a.status === "COMPLETED").map((a) => a.lessonId)
  )
  const inProgressLessonIds = new Set(
    assignments.filter((a) => a.status === "IN_PROGRESS").map((a) => a.lessonId)
  )

  const publishedLessons = course.lessons.filter((lp) => lp.lesson.status === "PUBLISHED")
  const completedCount = publishedLessons.filter((lp) => completedLessonIds.has(lp.lessonId)).length
  const progress = publishedLessons.length > 0 ? Math.round((completedCount / publishedLessons.length) * 100) : 0

  return (
    <div className="p-6 max-w-3xl mx-auto">
      {/* Back */}
      <Link href="/student/courses" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-5 transition-colors">
        <ChevronLeft className="w-4 h-4" />
        Все курсы
      </Link>

      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-2">
          <Badge variant="secondary">{getLevelLabel(course.level, "ru")}</Badge>
          <span className="text-sm text-muted-foreground">{publishedLessons.length} уроков</span>
        </div>
        <h1 className="text-2xl font-bold text-foreground">{course.titleRu}</h1>
        {course.titleHe && (
          <p className="text-muted-foreground hebrew-text mt-1" dir="rtl">{course.titleHe}</p>
        )}
        {course.descriptionRu && (
          <p className="text-sm text-muted-foreground mt-2">{course.descriptionRu}</p>
        )}

        {/* Progress bar */}
        {completedCount > 0 && (
          <div className="mt-4">
            <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
              <span>Прогресс: {completedCount} из {publishedLessons.length} уроков</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Lessons list */}
      <div className="space-y-2">
        {publishedLessons.map((lp, idx) => {
          const lesson = lp.lesson
          const done = completedLessonIds.has(lesson.id)
          const inProgress = inProgressLessonIds.has(lesson.id)
          // Allow sequential access: first lesson always unlocked, rest unlock after prev completed
          const prevDone = idx === 0 || completedLessonIds.has(publishedLessons[idx - 1]?.lessonId ?? "")
          const unlocked = prevDone || done || inProgress

          return (
            <div key={lp.id}>
              {unlocked ? (
                <Link href={`/student/lessons/${lesson.id}`}>
                  <LessonRow lesson={lesson} idx={idx} done={done} inProgress={inProgress} unlocked />
                </Link>
              ) : (
                <LessonRow lesson={lesson} idx={idx} done={done} inProgress={inProgress} unlocked={false} />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function LessonRow({
  lesson, idx, done, inProgress, unlocked,
}: {
  lesson: { titleRu: string; titleHe?: string | null; descriptionRu?: string | null; durationMinutes?: number | null }
  idx: number
  done: boolean
  inProgress: boolean
  unlocked: boolean
}) {
  return (
    <div className={`flex items-center gap-4 p-4 bg-card border rounded-xl transition-all
      ${done ? "border-green-200 dark:border-green-900" : "border-border"}
      ${unlocked ? "hover:border-primary/40 hover:shadow-sm cursor-pointer" : "opacity-60 cursor-not-allowed"}
    `}>
      <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0
        ${done ? "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300"
          : inProgress ? "bg-blue-100 text-blue-700"
          : unlocked ? "bg-primary/10 text-primary"
          : "bg-muted text-muted-foreground"}
      `}>
        {done ? <CheckCircle2 className="w-5 h-5" />
          : !unlocked ? <Lock className="w-4 h-4" />
          : idx + 1}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
          {inProgress && !done && (
            <Badge className="text-xs bg-blue-100 text-blue-700 hover:bg-blue-100">В процессе</Badge>
          )}
          {lesson.durationMinutes && (
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <Clock className="w-3 h-3" /> {lesson.durationMinutes} мин
            </span>
          )}
        </div>
        <p className="font-medium text-foreground text-sm">{lesson.titleRu}</p>
        {lesson.titleHe && (
          <p className="text-xs text-muted-foreground hebrew-text" dir="rtl">{lesson.titleHe}</p>
        )}
        {lesson.descriptionRu && (
          <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{lesson.descriptionRu}</p>
        )}
      </div>
      {unlocked && <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />}
    </div>
  )
}
