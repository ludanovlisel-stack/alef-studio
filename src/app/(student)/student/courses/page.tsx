export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { getLevelLabel } from "@/lib/utils"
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

  const LEVEL_ORDER = ["ZERO", "ALEF", "ALEF_PLUS", "BET", "GIMEL", "DALET", "HE", "YAEL"]

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Курсы</h1>
        <p className="text-muted-foreground text-sm mt-1">Доступные учебные программы</p>
      </div>

      {courses.length === 0 ? (
        <div className="text-center py-20">
          <GraduationCap className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-40" />
          <p className="text-muted-foreground">Пока нет доступных курсов</p>
        </div>
      ) : (
        <div className="space-y-3">
          {courses.map((course) => {
            const enrolled = course.enrollments[0]
            const lessonCount = course._count.lessons
            const levelIdx = LEVEL_ORDER.indexOf(course.level)
            const studentIdx = LEVEL_ORDER.indexOf(student.currentLevel)
            const isCurrentLevel = levelIdx <= studentIdx + 1

            return (
              <Link key={course.id} href={`/student/courses/${course.slug}`}>
                <div className="group flex items-center gap-4 p-4 bg-card border border-border rounded-xl hover:border-primary/40 hover:shadow-sm transition-all">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                    <BookOpen className="w-6 h-6 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <Badge variant="secondary" className="text-xs">{getLevelLabel(course.level, "ru")}</Badge>
                      {enrolled && !enrolled.completedAt && (
                        <Badge className="text-xs bg-blue-100 text-blue-700 hover:bg-blue-100">В процессе</Badge>
                      )}
                      {enrolled?.completedAt && (
                        <Badge className="text-xs bg-green-100 text-green-700 hover:bg-green-100">Завершён</Badge>
                      )}
                      {isCurrentLevel && !enrolled && (
                        <Badge className="text-xs bg-violet-100 text-violet-700 hover:bg-violet-100">Рекомендуется</Badge>
                      )}
                    </div>
                    <p className="font-semibold text-foreground leading-tight">{course.titleRu}</p>
                    {course.titleHe && (
                      <p className="text-sm text-muted-foreground hebrew-text" dir="rtl">{course.titleHe}</p>
                    )}
                    {course.descriptionRu && (
                      <p className="text-xs text-muted-foreground line-clamp-2 mt-1">{course.descriptionRu}</p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">{lessonCount} уроков</p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0 group-hover:text-primary transition-colors" />
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
