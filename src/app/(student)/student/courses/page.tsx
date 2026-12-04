export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { cn, getLevelLabel } from "@/lib/utils"
import { BookOpen, ChevronRight, GraduationCap } from "lucide-react"

export const metadata = { title: "Курсы" }

export default async function StudentCoursesPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const student = await db.studentProfile.findUnique({ where: { userId: session.user.id } })
  if (!student) redirect("/student/setup")

  const courses = await db.course.findMany({
    where: { isPublished: true, deletedAt: null },
    include: {
      _count: { select: { lessons: true } },
      enrollments: {
        where: { studentId: student.id },
        select: { completedAt: true, isActive: true },
      },
    },
    orderBy: [{ sortOrder: "asc" }, { level: "asc" }],
  })

  const LEVEL_ORDER = ["ZERO", "ALEF", "ALEF_PLUS", "BET", "GIMEL", "DALET", "HE"]

  return (
    <div className="mx-auto max-w-3xl px-5 py-6 sm:px-8 sm:py-8">
      <div className="mb-6">
        <h1 className="text-[38px] leading-tight text-lx-text">Курсы</h1>
        <p className="mt-1 text-sm text-lx-muted">Доступные учебные программы</p>
      </div>

      {courses.length === 0 ? (
        <div className="py-20 text-center">
          <GraduationCap className="mx-auto mb-4 h-12 w-12 text-lx-sand/50" strokeWidth={1.2} />
          <p className="text-lx-muted">Пока нет доступных курсов</p>
        </div>
      ) : (
        <div className="space-y-3">
          {courses.map((course) => {
            const enrolled = course.enrollments[0]
            const lessonCount = course._count.lessons
            const levelIdx = LEVEL_ORDER.indexOf(course.level)
            const studentIdx = LEVEL_ORDER.indexOf(student.currentLevel)
            const isCurrentLevel = levelIdx <= studentIdx + 1
            const inProgress = enrolled && !enrolled.completedAt

            return (
              <Link key={course.id} href={`/student/courses/${course.slug}`} className="block">
                <div className={cn(
                  "lx-glass lx-rim group flex items-center gap-4 p-4 transition-transform duration-200 hover:-translate-y-0.5",
                  inProgress && "!border-[rgba(246,220,170,0.5)]",
                )}>
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[rgba(246,230,204,0.25)] bg-[rgba(4,31,36,0.45)]">
                    <BookOpen className="h-6 w-6 text-lx-sand" strokeWidth={1.4} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-full border border-[rgba(246,230,204,0.2)] px-2 py-0.5 font-semibold text-lx-cream">{getLevelLabel(course.level, "ru")}</span>
                      {inProgress && <span className="lx-btn-sand rounded-full px-2 py-0.5 font-semibold">В процессе</span>}
                      {enrolled?.completedAt && <span className="rounded-full bg-[rgba(40,124,121,0.35)] px-2 py-0.5 font-semibold text-lx-glow">Завершён</span>}
                      {isCurrentLevel && !enrolled && <span className="rounded-full bg-[rgba(246,230,204,0.1)] px-2 py-0.5 font-semibold text-lx-sand">Рекомендуется</span>}
                    </div>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <p className="font-display text-[22px] leading-tight text-lx-text">{course.titleRu}</p>
                      {course.titleHe && <p className="font-hebrew text-[15px] text-lx-cream/75" dir="rtl">{course.titleHe}</p>}
                    </div>
                    {course.descriptionRu && <p className="mt-1 line-clamp-2 text-[13px] text-lx-muted">{course.descriptionRu}</p>}
                    <p className="mt-1 text-xs text-lx-muted">{lessonCount} уроков</p>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-lx-cream/70 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
