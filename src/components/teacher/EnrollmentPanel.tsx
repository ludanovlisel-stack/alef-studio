"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { getLevelLabel } from "@/lib/utils"
import { Plus, X, GraduationCap, BookOpen, ChevronDown } from "lucide-react"
import { toast } from "sonner"
import Link from "next/link"
import { enrollStudentInCourse, unenrollStudentFromCourse } from "@/server/actions/teacher"

interface Course {
  id: string
  titleRu: string
  level: string
  isPublished: boolean
  _count: { lessons: number }
}

interface Enrollment {
  courseId: string
  enrolledAt: Date
  isActive: boolean
  course: { id: string; titleRu: string; level: string; _count: { lessons: number } }
}

interface Props {
  studentId: string
  enrollments: Enrollment[]
  availableCourses: Course[]
}

export default function EnrollmentPanel({ studentId, enrollments, availableCourses }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [showAdd, setShowAdd] = useState(false)
  const [removingId, setRemovingId] = useState<string | null>(null)
  const [addingId, setAddingId] = useState<string | null>(null)

  const activeEnrollments = enrollments.filter((e) => e.isActive)
  const enrolledIds = new Set(activeEnrollments.map((e) => e.courseId))
  const notEnrolled = availableCourses.filter((c) => !enrolledIds.has(c.id))

  function handleEnroll(courseId: string) {
    setAddingId(courseId)
    startTransition(async () => {
      const result = await enrollStudentInCourse(studentId, courseId)
      setAddingId(null)
      if (result.success) {
        toast.success("Ученик записан на курс")
        setShowAdd(false)
        router.refresh()
      } else {
        toast.error(result.error)
      }
    })
  }

  function handleUnenroll(courseId: string) {
    setRemovingId(courseId)
    startTransition(async () => {
      const result = await unenrollStudentFromCourse(studentId, courseId)
      setRemovingId(null)
      if (result.success) {
        toast.success("Ученик отчислен с курса")
        router.refresh()
      } else {
        toast.error(result.error)
      }
    })
  }

  return (
    <div className="bg-card border rounded-card p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-small font-semibold text-foreground flex items-center gap-2">
          <GraduationCap className="w-4 h-4 text-muted-foreground" />
          Курсы
          {activeEnrollments.length > 0 && (
            <span className="text-label text-muted-foreground font-normal">({activeEnrollments.length})</span>
          )}
        </h2>
        {notEnrolled.length > 0 && (
          <Button size="sm" variant="outline" onClick={() => setShowAdd((v) => !v)}>
            <Plus className="w-3.5 h-3.5 me-1.5" />
            Записать на курс
            {showAdd && <ChevronDown className="w-3.5 h-3.5 ms-1 rotate-180" />}
          </Button>
        )}
      </div>

      {/* Add panel */}
      {showAdd && (
        <div className="mb-4 p-4 bg-muted/40 border border-border rounded-card">
          <p className="text-label font-medium text-muted-foreground mb-3 uppercase tracking-wide">
            Доступные курсы
          </p>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {notEnrolled.map((course) => (
              <div
                key={course.id}
                className="flex items-center justify-between gap-3 px-3 py-2.5 bg-card border border-border rounded-chip"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Badge variant="outline" className="text-label shrink-0">
                    {getLevelLabel(course.level, "ru")}
                  </Badge>
                  <span className="text-small font-medium truncate">{course.titleRu}</span>
                  <span className="text-label text-muted-foreground shrink-0">
                    {course._count.lessons} ур.
                  </span>
                </div>
                <Button
                  size="sm"
                  disabled={isPending && addingId === course.id}
                  onClick={() => handleEnroll(course.id)}
                >
                  Записать
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active enrollments */}
      {activeEnrollments.length === 0 ? (
        <div className="text-center py-8 border-2 border-dashed border-border rounded-card">
          <BookOpen className="w-8 h-8 mx-auto mb-2 text-muted-foreground opacity-40" />
          <p className="text-small text-muted-foreground">Ученик не записан ни на один курс</p>
        </div>
      ) : (
        <div className="space-y-2">
          {activeEnrollments.map((e) => (
            <div
              key={e.courseId}
              className="flex items-center gap-3 p-3 bg-muted/30 border border-border rounded-card"
            >
              <Badge variant="outline" className="text-label shrink-0">
                {getLevelLabel(e.course.level, "ru")}
              </Badge>
              <Link
                href={`/teacher/courses/${e.courseId}`}
                className="flex-1 text-small font-medium hover:text-primary transition-colors truncate"
              >
                {e.course.titleRu}
              </Link>
              <span className="text-label text-muted-foreground shrink-0">
                {e.course._count.lessons} ур.
              </span>
              <span className="text-label text-muted-foreground shrink-0">
                с {new Date(e.enrolledAt).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}
              </span>
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 hover:text-destructive shrink-0"
                disabled={isPending && removingId === e.courseId}
                onClick={() => handleUnenroll(e.courseId)}
                title="Отчислить с курса"
              >
                <X className="w-3.5 h-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
