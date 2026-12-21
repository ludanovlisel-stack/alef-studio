export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { cn, getLevelLabel } from "@/lib/utils"
import { CheckCircle2, Clock, ChevronLeft, ChevronRight, Lock } from "lucide-react"
import { coveredLabel, studentLessonAccess } from "@/server/services/lesson-access"

interface Props { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  // Same rule as the page: a draft or deleted course does not give its title away
  const course = await db.course.findUnique({ where: { slug, isPublished: true, deletedAt: null }, select: { titleRu: true } })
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

  const access = await studentLessonAccess(student.id)
  const publishedLessons = course.lessons.filter((lp) => lp.lesson.status === "PUBLISHED")
  const completedCount = publishedLessons.filter((lp) => completedLessonIds.has(lp.lessonId)).length
  const progress = publishedLessons.length > 0 ? Math.round((completedCount / publishedLessons.length) * 100) : 0

  return (
    <div className="mx-auto max-w-3xl px-5 py-6 sm:px-8 sm:py-8">
      {/* Back */}
      <Link href="/student/courses" className="mb-5 inline-flex items-center gap-1 text-small text-lx-muted transition-colors hover:text-lx-cream">
        <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
        Все курсы
      </Link>

      {/* Header */}
      <div className="lx-glass lx-rim mb-6 p-5 sm:p-6">
        <div className="mb-2 flex items-center gap-2 text-label">
          <span className="rounded-full border border-lx-cream/20 px-2 py-0.5 font-semibold text-lx-cream">{getLevelLabel(course.level, "ru")}</span>
          <span className="text-lx-muted">{publishedLessons.length} уроков</span>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">{course.titleRu}</h1>
          {course.titleHe && <p className="font-hebrew text-lead text-lx-cream/80" dir="rtl">{course.titleHe}</p>}
        </div>
        {course.descriptionRu && <p className="mt-2 text-small text-lx-muted">{course.descriptionRu}</p>}

        {/* Progress bar */}
        {completedCount > 0 && (
          <div className="mt-4">
            <div className="mb-1.5 flex justify-between text-label text-lx-muted">
              <span>Прогресс: {completedCount} из {publishedLessons.length} уроков</span>
              <span className="font-semibold text-lx-sand">{progress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-lx-deep/60">
              <div className="h-full rounded-full bg-[linear-gradient(90deg,#f6e6cc,#dfbd91)] shadow-[0_0_10px_rgba(223,189,145,0.5)] transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}
      </div>

      {/* Lessons list */}
      <ol className="space-y-2.5">
        {publishedLessons.map((lp, idx) => {
          const lesson = lp.lesson
          const done = completedLessonIds.has(lesson.id)
          const inProgress = inProgressLessonIds.has(lesson.id)
          // Lessons open on the days of the classes (see lesson-access)
          const unlocked = access.open.has(lesson.id)

          return (
            <li key={lp.id}>
              {unlocked ? (
                <Link href={`/student/lessons/${lesson.id}`} className="block">
                  <LessonRow lesson={lesson} idx={idx} done={done} inProgress={inProgress} unlocked covered={coveredLabel(access, lesson.id)} />
                </Link>
              ) : (
                <div aria-disabled="true">
                  <LessonRow lesson={lesson} idx={idx} done={done} inProgress={inProgress} unlocked={false} />
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function LessonRow({
  lesson, idx, done, inProgress, unlocked, covered,
}: {
  lesson: { titleRu: string; titleHe?: string | null; descriptionRu?: string | null; durationMinutes?: number | null }
  idx: number
  done: boolean
  inProgress: boolean
  unlocked: boolean
  covered?: string | null
}) {
  const current = inProgress && !done
  return (
    <div className={cn(
      "lx-glass group flex items-center gap-4 p-4 transition-colors",
      unlocked ? "hover:border-lx-cream/35" : "cursor-not-allowed opacity-60",
      current && "!border-[rgba(246,220,170,0.5)]",
    )}>
      <span className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-small font-bold tabular-nums",
        done ? "border border-lx-glow/50 bg-lx-teal/35 text-lx-glow"
          : current ? "lx-btn-sand shadow-[0_0_20px_rgba(246,220,170,0.45)]"
          : unlocked ? "border border-lx-cream/45 bg-[#0b3a3d] text-lx-cream"
          : "border border-lx-cream/18 bg-lx-deep/70 text-lx-muted",
      )}>
        {done ? <CheckCircle2 className="h-5 w-5" /> : !unlocked ? <Lock className="h-4 w-4" /> : idx + 1}
      </span>
      <div className="min-w-0 flex-1">
        <div className="mb-0.5 flex flex-wrap items-center gap-2.5 text-label text-lx-muted">
          {current && <span className="font-semibold text-lx-sand">В процессе</span>}
          {done && <span className="text-lx-glow">Пройден</span>}
          {lesson.durationMinutes && (
            <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {lesson.durationMinutes} мин</span>
          )}
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <p className="text-body font-medium text-lx-text">{lesson.titleRu}</p>
          {lesson.titleHe && <p className="font-hebrew text-small text-lx-cream/75" dir="rtl">{lesson.titleHe}</p>}
        </div>
        {covered && <p className="mt-0.5 text-label font-semibold text-lx-glow">{covered}</p>}
        {lesson.descriptionRu && <p className="mt-0.5 line-clamp-1 text-label text-lx-muted">{lesson.descriptionRu}</p>}
      </div>
      {unlocked && <ChevronRight className="h-4 w-4 shrink-0 text-lx-cream/70 rtl:rotate-180" />}
    </div>
  )
}
