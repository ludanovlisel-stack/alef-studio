export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { getLevelLabel } from "@/lib/utils"
import { Plus, BookOpen, Users, Eye, Settings2 } from "lucide-react"

export default async function TeacherCoursesPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const courses = await db.course.findMany({
    where: { deletedAt: null },
    include: {
      _count: { select: { lessons: true, enrollments: true } },
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  })

  const publishedCount = courses.filter((c) => c.isPublished).length
  const draftCount = courses.filter((c) => !c.isPublished).length

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Курсы</h1>
          <p className="text-muted-foreground text-sm mt-1">
            {publishedCount} опубликован{publishedCount !== 1 ? "о" : ""} · {draftCount} черновик{draftCount !== 1 ? "а" : ""}
          </p>
        </div>
        <Link href="/teacher/courses/new">
          <Button>
            <Plus className="w-4 h-4 mr-2" />
            Создать курс
          </Button>
        </Link>
      </div>

      {courses.length === 0 ? (
        <div className="text-center py-20">
          <BookOpen className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-40" />
          <h2 className="text-lg font-medium text-foreground mb-2">Нет курсов</h2>
          <p className="text-muted-foreground mb-6">Создайте первый курс и добавьте в него уроки</p>
          <Link href="/teacher/courses/new">
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Создать курс
            </Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {courses.map((course) => (
            <div
              key={course.id}
              className="flex items-center gap-4 p-4 bg-card border border-border rounded-xl hover:border-primary/40 transition-colors group"
            >
              {/* Icon */}
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <BookOpen className="w-6 h-6 text-primary" />
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span
                    className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                      course.isPublished
                        ? "bg-green-100 text-green-800"
                        : "bg-yellow-100 text-yellow-800"
                    }`}
                  >
                    {course.isPublished ? "Опубликован" : "Черновик"}
                  </span>
                  <Badge variant="outline" className="text-xs">
                    {getLevelLabel(course.level, "ru")}
                  </Badge>
                </div>
                <h3 className="font-semibold text-foreground leading-tight">{course.titleRu}</h3>
                {course.titleHe && (
                  <p className="text-sm text-muted-foreground hebrew-text" dir="rtl">
                    {course.titleHe}
                  </p>
                )}
                {course.descriptionRu && (
                  <p className="text-sm text-muted-foreground line-clamp-1 mt-0.5">{course.descriptionRu}</p>
                )}
              </div>

              {/* Stats */}
              <div className="flex items-center gap-4 text-sm text-muted-foreground shrink-0">
                <span className="flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5" />
                  {course._count.lessons}
                </span>
                <span className="flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" />
                  {course._count.enrollments}
                </span>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <Link href={`/student/courses/${course.slug}`} target="_blank">
                  <Button size="icon" variant="ghost" title="Просмотр">
                    <Eye className="w-4 h-4" />
                  </Button>
                </Link>
                <Link href={`/teacher/courses/${course.id}`}>
                  <Button size="icon" variant="ghost" title="Редактировать">
                    <Settings2 className="w-4 h-4" />
                  </Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
