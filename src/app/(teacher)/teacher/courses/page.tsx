export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { getLevelLabel } from "@/lib/utils"
import { ChevronDown, Settings2, FileText, BookOpen } from "lucide-react"
import { StudentSelector } from "@/components/teacher/StudentSelector"
import { loadStudentProgram } from "@/server/services/student-program"

export const metadata = { title: "План ученика" }

export default async function StudentPlanPage({
  searchParams,
}: {
  searchParams: Promise<{ student?: string }>
}) {
  const session = await auth()
  // The page checks the role itself: a student's request must not reach its data even past the layout (audit 12.12.2026)
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const teacher = await db.teacherProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  })
  if (!teacher) redirect("/teacher")

  const students = await db.studentProfile.findMany({
    where: { teacherId: teacher.id, archivedAt: null, isActive: true },
    select: { id: true, firstName: true, lastName: true, currentLevel: true, isMinor: true, goals: true },
    orderBy: { firstName: "asc" },
  })

  const sp = await searchParams
  const selectedId = sp.student ?? students[0]?.id
  const student = students.find((s) => s.id === selectedId) ?? students[0]

  if (!student) {
    return (
      <div className="p-5 max-w-2xl mx-auto space-y-5 pb-10">
        <div className="pt-1">
          <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">План ученика</h1>
        </div>
        <div className="text-center py-16 bg-white border rounded-card">
          <p className="text-muted-foreground text-small">Нет активных учеников</p>
          <Button asChild className="mt-4 bg-gray-900 hover:bg-gray-800 text-white rounded-card" size="sm">
            <Link href="/teacher/students/new">Добавить ученика</Link>
          </Button>
        </div>
      </div>
    )
  }

  // Get lessons for the "lesson to prepare" dropdown
  const lessons = await db.lesson.findMany({
    where: { authorId: session.user.id, deletedAt: null, status: { not: "ARCHIVED" } },
    select: { id: true, titleRu: true },
    orderBy: { createdAt: "asc" },
    take: 20,
  })

  // Get current/next assignment for this student
  // The next lesson in the student's programme order (the same programme as their cabinet)
  const nextAssignment = (await loadStudentProgram(student.id)).items.find((i) => i.status !== "COMPLETED") ?? null

  // Get diagnostic info
  const diagnostic = await db.diagnosticSession.findFirst({
    where: { studentId: student.id, status: "COMPLETED" },
    orderBy: { completedAt: "desc" },
    select: { finalLevel: true, completedAt: true },
  })

  return (
    <div className="p-5 max-w-2xl mx-auto space-y-5 pb-10">
      {/* Header */}
      <div className="pt-1 flex flex-wrap items-center justify-between gap-y-3 gap-3">
        <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">План ученика</h1>

        <StudentSelector students={students} selectedId={student.id} basePath="/teacher/courses" />
      </div>

      {/* Student info card */}
      <div className="bg-white border rounded-card p-5 shadow-sm space-y-4">
        {/* Входная диагностика */}
        <div className="flex items-center gap-3 pb-4 border-b">
          <div className="w-10 h-10 rounded-full bg-violet-100 flex items-center justify-center shrink-0">
            <span className="font-bold text-violet-700 text-lead">{student.firstName[0]}</span>
          </div>
          <div className="flex-1">
            <p className="font-semibold">{student.firstName} {student.lastName}</p>
            <div className="flex items-center gap-2 text-label text-muted-foreground">
              <span className="bg-violet-50 text-violet-700 border border-violet-100 rounded-full px-2 py-0.5 font-medium">
                {getLevelLabel(student.currentLevel)}
              </span>
              <span>·</span>
              <span>с нуля</span>
              {diagnostic && (
                <>
                  <span>·</span>
                  <span>Диагностика пройдена</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Входная диагностика block */}
        {!diagnostic ? (
          <div className="space-y-2">
            <p className="text-small font-semibold">Входная диагностика</p>
            <p className="text-label text-muted-foreground">Пройдите диагностику, чтобы определить уровень ученика</p>
            <Button asChild variant="outline" size="sm" className="rounded-card">
              <Link href={`/teacher/diagnostics/${student.id}`}>Начать диагностику</Link>
            </Button>
          </div>
        ) : (
          <div className="text-label text-muted-foreground">
            <span className="text-emerald-600 font-medium">✓ Диагностика завершена</span>
            {" · "}Уровень: {getLevelLabel(diagnostic.finalLevel ?? student.currentLevel)}
          </div>
        )}

        {/* Quick action buttons */}
        <div className="flex gap-2 pt-1">
          <Button asChild variant="outline" size="sm" className="flex-1 rounded-card text-label">
            <Link href={`/teacher/students/${student.id}`}>
              <Settings2 className="h-3.5 w-3.5" />
              Настройки плана
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="flex-1 rounded-card text-label">
            <Link href={`/teacher/lessons`}>
              <FileText className="h-3.5 w-3.5" />
              Отчёт после урока
            </Link>
          </Button>
        </div>
      </div>

      {/* Lesson to prepare */}
      <div className="bg-white border rounded-card p-5 shadow-sm space-y-3">
        <h2 className="font-semibold">Урок для подготовки</h2>
        <div className="relative">
          <select aria-label="Урок для подготовки" defaultValue={nextAssignment?.lessonId ?? ""} className="w-full appearance-none bg-muted/30 border rounded-card ps-4 pe-10 py-2.5 text-small focus:outline-none focus:ring-2 focus:ring-violet-200">
            {!nextAssignment && <option value="">Выберите урок</option>}
            {lessons.map((l) => (
              <option key={l.id} value={l.id}>{l.titleRu}</option>
            ))}
          </select>
          <ChevronDown className="absolute end-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        </div>

        <div className="space-y-1">
          <p className="text-label font-medium text-muted-foreground">Учебный материал</p>
          <div className="relative">
            <select aria-label="Учебный материал" className="w-full appearance-none bg-muted/30 border rounded-card ps-4 pe-10 py-2.5 text-small focus:outline-none focus:ring-2 focus:ring-violet-200">
              <option>Подобрать по уровню и теме</option>
            </select>
            <ChevronDown className="absolute end-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Recommended course */}
      <div className="bg-gradient-to-br from-violet-50 to-indigo-50 border border-violet-100 rounded-card p-5 space-y-3">
        <div className="flex items-center gap-2 text-label text-violet-600 font-semibold uppercase tracking-wide">
          <BookOpen className="h-3.5 w-3.5" />
          Предложение для ученика
        </div>
        <p className="text-label text-muted-foreground">Практика</p>
        <p className="font-semibold leading-snug">
          Поурочный план иврита с нуля — 70 занятий
        </p>
        <Button asChild size="sm" className="bg-violet-600 hover:bg-violet-700 text-white rounded-card font-semibold w-full">
          <Link href="/teacher/lessons">Смотреть все уроки</Link>
        </Button>
      </div>
    </div>
  )
}
