export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { redirect } from "next/navigation"
import Link from "next/link"
import { ArrowRight, BookOpenText, ChevronRight, ClipboardList, Folder, Layers, MessagesSquare, Puzzle, Target } from "lucide-react"

export const metadata = { title: "Библиотека" }

const CATEGORIES = [
  { label: "Карточки слов", labelHe: "כרטיסיות מילים", Icon: Layers, href: "/teacher/flashcards", countKey: "flashcards" as const, unit: "слов" },
  { label: "Чтение", labelHe: "קריאה", Icon: BookOpenText, href: "/teacher/materials/list?type=reading", countKey: "reading" as const, unit: "фраз" },
  { label: "Разговор", labelHe: "שיחה", Icon: MessagesSquare, href: "/teacher/materials/list?type=conversation", countKey: "conversation" as const, unit: "заданий" },
  { label: "Грамматика", labelHe: "דקדוק", Icon: Puzzle, href: "/teacher/materials/list?type=grammar", countKey: "grammar" as const, unit: "разборов" },
  { label: "Мини-тесты", labelHe: "בחנים", Icon: Target, href: "/teacher/diagnostics", countKey: "tests" as const, unit: "тестов" },
  { label: "Домашние задания", labelHe: "שיעורי בית", Icon: ClipboardList, href: "/teacher/homework", countKey: "homework" as const, unit: "заданий" },
]

export default async function MaterialsPage() {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const teacher = await db.teacherProfile.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  })
  if (!teacher) redirect("/teacher")

  // Count materials for each category
  const [flashcardCount, , homeworkCount] = await Promise.all([
    db.flashcard.count({ where: { lesson: { authorId: session.user.id }, isActive: true } }),
    db.material.count({ where: { deletedAt: null } }),
    db.homeworkAssignment.count({ where: { student: { teacherId: teacher.id } } }),
  ])

  const counts: Record<string, number> = {
    flashcards: flashcardCount,
    reading: 0,
    conversation: 0,
    grammar: 0,
    tests: 0,
    homework: homeworkCount,
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-5 pb-10">
      <div className="pt-1">
        <h1 className="text-[38px] leading-tight text-lx-text">Библиотека</h1>
        <p className="mt-1 text-sm text-lx-muted">Выбери, что потренировать на уроке.</p>
      </div>

      {/* Мои материалы — teacher's uploaded files */}
      <Link
        href="/teacher/materials/list"
        className="lx-glass lx-rim group flex items-center gap-4 p-4 transition-transform duration-200 hover:-translate-y-0.5"
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[rgba(246,230,204,0.25)] bg-[rgba(4,31,36,0.45)]">
          <Folder className="h-5 w-5 text-lx-sand" strokeWidth={1.5} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-lx-text">Мои материалы</p>
          <p className="text-sm text-lx-muted">Файлы, ссылки и тексты преподавателя</p>
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 text-lx-cream/70 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
      </Link>

      {/* 6 category tiles */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {CATEGORIES.map(({ label, labelHe, Icon, href, countKey, unit }) => (
          <Link
            key={label}
            href={href}
            className="lx-glass lx-rim group relative flex min-h-[128px] flex-col justify-between overflow-hidden p-4 transition-transform duration-200 hover:-translate-y-0.5"
          >
            <span aria-hidden="true" className="pointer-events-none absolute -end-10 -top-10 h-32 w-32 rounded-full bg-[radial-gradient(circle,rgba(246,220,170,0.14),transparent_70%)]" />
            <div className="flex items-start justify-between gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[rgba(246,230,204,0.25)] bg-[rgba(4,31,36,0.45)]">
                <Icon className="h-5 w-5 text-lx-sand drop-shadow-[0_0_8px_rgba(223,189,145,0.4)]" strokeWidth={1.4} />
              </span>
              <p className="font-hebrew text-end text-[14px] text-lx-cream/80" dir="rtl">{labelHe}</p>
            </div>
            <div className="mt-3 flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="font-display text-[23px] leading-tight text-lx-text">{label}</p>
                {counts[countKey] > 0 && (
                  <p className="mt-0.5 text-xs text-lx-muted">
                    {counts[countKey]} {unit}
                  </p>
                )}
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[rgba(246,230,204,0.4)] text-lx-cream transition-colors group-hover:bg-[rgba(246,230,204,0.12)]">
                <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
