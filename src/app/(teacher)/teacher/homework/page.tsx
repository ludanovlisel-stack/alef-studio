export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Plus, BookOpen, ChevronDown } from "lucide-react"
import { StudentSelector } from "@/components/teacher/StudentSelector"

export const metadata = { title: "Домашние задания" }

const TAB_LABELS = { assigned: "Задано ученику", all: "Все задания" } as const
type Tab = keyof typeof TAB_LABELS

const STATUS_LABELS: Record<string, string> = {
  NOT_STARTED: "Не начато",
  IN_PROGRESS: "Выполняется",
  SUBMITTED: "На проверке",
  REVIEWED: "Проверено",
  OVERDUE: "Просрочено",
}

export default async function TeacherHomeworkPage({
  searchParams,
}: {
  searchParams: Promise<{ student?: string; studentId?: string; tab?: string }>
}) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) redirect("/login")

  const students = await db.studentProfile.findMany({
    where: { teacherId: teacher.id, archivedAt: null, isActive: true },
    select: { id: true, firstName: true, lastName: true },
    orderBy: { firstName: "asc" },
  })

  const sp = await searchParams
  const tab = (sp.tab ?? "assigned") as Tab
  // «Все задания» on a student's page links with studentId: open that student, not the first in the list
  const selectedId = sp.student ?? sp.studentId ?? students[0]?.id
  const student = students.find((s) => s.id === selectedId) ?? students[0]

  const statusFilter = tab === "assigned"
    ? { status: { in: ["NOT_STARTED", "IN_PROGRESS", "SUBMITTED"] as ["NOT_STARTED", "IN_PROGRESS", "SUBMITTED"] } }
    : {}

  const homeworks = await db.homeworkAssignment.findMany({
    where: {
      student: { teacherId: teacher.id },
      ...(student ? { studentId: student.id } : {}),
      ...statusFilter,
    },
    include: {
      student: { select: { firstName: true, lastName: true } },
      lesson: { select: { titleRu: true } },
    },
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    take: 30,
  })

  return (
    <div className="p-5 max-w-2xl mx-auto space-y-5 pb-10">
      {/* Header */}
      <div className="pt-1 flex flex-wrap items-start justify-between gap-y-3 gap-3">
        <div>
          <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Домашние задания</h1>
          <p className="text-small text-muted-foreground mt-1">Назначай задания и отмечай выполненные шаги.</p>
        </div>
        <StudentSelector students={students} selectedId={selectedId ?? ""} basePath="/teacher/homework" />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-muted rounded-card">
        {(Object.keys(TAB_LABELS) as Tab[]).map((t) => (
          <Link
            key={t}
            href={`/teacher/homework?tab=${t}${student ? `&student=${student.id}` : ""}`}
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

      {/* Topic filter */}
      <div className="relative">
        <select aria-label="Тема" className="w-full appearance-none bg-white border rounded-card ps-4 pe-10 py-2.5 text-small focus:outline-none focus:ring-2 focus:ring-violet-200">
          <option>Все темы</option>
        </select>
        <ChevronDown className="absolute end-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
      </div>

      {/* New homework button */}
      <Button asChild className="w-full bg-gray-900 hover:bg-gray-800 text-white rounded-card font-semibold" size="sm">
        <Link href="/teacher/homework/new">
          <Plus className="h-4 w-4" />
          Новое задание
        </Link>
      </Button>

      {/* Homework list / empty state */}
      {homeworks.length === 0 ? (
        <div className="bg-white border rounded-card p-10 text-center shadow-sm space-y-3">
          <BookOpen className="h-10 w-10 text-muted-foreground/30 mx-auto" />
          <p className="font-semibold text-foreground">Домашних заданий пока нет</p>
          <Button asChild variant="outline" size="sm" className="rounded-card">
            <Link href="/teacher/homework/new">Выбрать задание</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          {homeworks.map((hw) => (
            <Link
              key={hw.id}
              href={`/teacher/homework/${hw.id}`}
              className="flex items-center gap-3 p-4 bg-white border rounded-card hover:shadow-sm transition-all group"
            >
              <div className="w-9 h-9 rounded-full bg-violet-100 flex items-center justify-center shrink-0 font-semibold text-violet-700 text-small">
                {hw.student.firstName[0]}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-small font-semibold truncate group-hover:text-violet-600 transition-colors">
                  {hw.title}
                </p>
                <div className="flex items-center gap-2 text-label text-muted-foreground mt-0.5">
                  <span>{hw.student.firstName} {hw.student.lastName}</span>
                  {hw.lesson && <><span>·</span><span>{hw.lesson.titleRu}</span></>}
                </div>
              </div>
              <div className="shrink-0 text-end">
                <span className={`text-label font-medium rounded-full px-2.5 py-0.5 ${
                  hw.status === "SUBMITTED" ? "bg-orange-100 text-orange-700" :
                  hw.status === "REVIEWED" ? "bg-emerald-100 text-emerald-700" :
                  hw.status === "OVERDUE" ? "bg-red-100 text-red-700" :
                  "bg-gray-100 text-gray-600"
                }`}>
                  {STATUS_LABELS[hw.status] ?? hw.status}
                </span>
                {hw.dueDate && (
                  <p className="text-label text-muted-foreground mt-1">
                    до {new Date(hw.dueDate).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}
                  </p>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
