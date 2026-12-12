export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { getLevelLabel } from "@/lib/utils"
import { ChevronDown, BookOpen, Star, PlusCircle } from "lucide-react"
import { StudentSelector } from "@/components/teacher/StudentSelector"
import { loadStudentProgram } from "@/server/services/student-program"

export const metadata = { title: "Прогресс" }

const SKILLS = [
  { key: "reading", label: "Чтение" },
  { key: "writing", label: "Письмо" },
  { key: "listening", label: "Аудирование" },
  { key: "speaking", label: "Устная речь" },
  { key: "grammar", label: "Грамматика" },
  { key: "vocabulary", label: "Словарный запас" },
]

export default async function ProgressPage({
  searchParams,
}: {
  searchParams: Promise<{ student?: string }>
}) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) redirect("/teacher")

  const students = await db.studentProfile.findMany({
    where: { teacherId: teacher.id, archivedAt: null, isActive: true },
    select: { id: true, firstName: true, lastName: true, currentLevel: true },
    orderBy: { firstName: "asc" },
  })

  const sp = await searchParams
  const selectedId = sp.student ?? students[0]?.id
  const selectedStudent = students.find((s) => s.id === selectedId) ?? students[0]

  if (!selectedStudent) {
    return (
      <div className="p-5 max-w-2xl mx-auto space-y-5 pb-10">
        <div className="pt-1">
          <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Прогресс</h1>
        </div>
        <div className="text-center py-16 bg-white border rounded-card">
          <p className="text-muted-foreground text-small">Нет активных учеников</p>
          <Button asChild className="mt-4 bg-gray-900 hover:bg-gray-800 text-white rounded-card" size="sm">
            <Link href="/teacher/students/new">
              <PlusCircle className="h-4 w-4" />
              Добавить ученика
            </Link>
          </Button>
        </div>
      </div>
    )
  }

  const [completedLessons, flashcardKnown, sessionHistory, program] = await Promise.all([
    db.lessonAssignment.findMany({
      where: { studentId: selectedStudent.id, status: "COMPLETED" },
      include: { lesson: { select: { titleRu: true } } },
      orderBy: { completedAt: "desc" },
      take: 20,
    }),
    db.flashcardProgress.count({
      where: { studentId: selectedStudent.id, repetitions: { gte: 3 } },
    }),
    db.calendarEvent.findMany({
      where: {
        studentId: selectedStudent.id,
        status: "COMPLETED",
      },
      orderBy: { startAt: "desc" },
      take: 10,
    }),
    // The figure itself is the student's programme, counted as everywhere else (the list above shows the last 20)
    loadStudentProgram(selectedStudent.id),
  ])

  // Group sessions by date
  const sessionsByDate: Record<string, typeof sessionHistory> = {}
  for (const event of sessionHistory) {
    const dateKey = new Date(event.startAt).toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "long",
      year: "numeric",
    })
    if (!sessionsByDate[dateKey]) sessionsByDate[dateKey] = []
    sessionsByDate[dateKey].push(event)
  }

  const stars = program.completed * 5 // rough estimate

  return (
    <div className="p-5 max-w-2xl mx-auto space-y-5 pb-10">
      <div className="pt-1 flex flex-wrap items-center justify-between gap-y-3 gap-3">
        <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Прогресс</h1>

        <StudentSelector students={students} selectedId={selectedStudent.id} basePath="/teacher/analytics" />
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white border rounded-card p-4 text-center shadow-sm">
          <p className="text-title font-bold text-foreground">{program.completed}</p>
          <p className="text-label text-muted-foreground mt-0.5">Пройдено уроков</p>
        </div>
        <div className="bg-white border rounded-card p-4 text-center shadow-sm">
          <p className="text-title font-bold text-foreground">{flashcardKnown}</p>
          <p className="text-label text-muted-foreground mt-0.5">Знакомых слов</p>
        </div>
        <div className="bg-white border rounded-card p-4 text-center shadow-sm">
          <div className="flex items-center justify-center gap-1">
            <Star className="h-4 w-4 text-amber-400 fill-amber-400" />
            <p className="text-title font-bold text-foreground">{stars}</p>
          </div>
          <p className="text-label text-muted-foreground mt-0.5">Звёзд за шаги</p>
        </div>
      </div>

      {/* Session history */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lead font-semibold">История занятий</h2>
          <Button variant="outline" size="sm" className="rounded-card text-label">
            Отметить активность
          </Button>
        </div>

        {Object.keys(sessionsByDate).length === 0 ? (
          <div className="bg-white border rounded-card p-6 text-center">
            <p className="text-small text-muted-foreground">Занятий пока нет</p>
          </div>
        ) : (
          <div className="space-y-3">
            {Object.entries(sessionsByDate).map(([date, events]) => (
              <div key={date} className="bg-white border rounded-card overflow-hidden shadow-sm">
                <div className="px-4 py-2.5 border-b bg-muted/30">
                  <p className="text-label font-semibold text-muted-foreground">{date}</p>
                </div>
                {events.map((event) => (
                  <div key={event.id} className="px-4 py-3 flex items-center gap-3">
                    <div className="w-7 h-7 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                      <BookOpen className="h-3.5 w-3.5 text-emerald-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-small font-medium truncate">{event.title || "Занятие"}</p>
                    </div>
                    <span className="text-label text-muted-foreground shrink-0">
                      {Math.round((event.endAt.getTime() - event.startAt.getTime()) / 60000)} мин
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Skills */}
      <section>
        <h2 className="text-lead font-semibold mb-3">Навыки и результаты</h2>
        <div className="bg-white border rounded-card divide-y shadow-sm overflow-hidden">
          {SKILLS.map((skill) => (
            <div key={skill.key} className="flex items-center justify-between px-4 py-3">
              <span className="text-small font-medium">{skill.label}</span>
              <div className="flex items-center gap-2">
                <span className="text-label text-muted-foreground">Нет оценки</span>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Completed lessons list */}
      {completedLessons.length > 0 && (
        <section>
          <h2 className="text-lead font-semibold mb-3">Освоение тем</h2>
          <div className="bg-white border rounded-card divide-y shadow-sm overflow-hidden">
            {completedLessons.map((a) => (
              <div key={a.id} className="flex items-center gap-3 px-4 py-3">
                <span className="text-emerald-500 text-small shrink-0">✓</span>
                <span className="text-small font-medium flex-1 truncate">{a.lesson.titleRu}</span>
                {a.completedAt && (
                  <span className="text-label text-muted-foreground shrink-0">
                    {new Date(a.completedAt).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
