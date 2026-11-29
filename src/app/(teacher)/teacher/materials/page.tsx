export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { redirect } from "next/navigation"
import Link from "next/link"
import { ChevronRight, Folder } from "lucide-react"
import { MaterialType } from "@prisma/client"

export const metadata = { title: "Библиотека" }

const CATEGORIES = [
  {
    label: "Карточки слов",
    labelHe: "כרטיסיות מילים",
    emoji: "🃏",
    bg: "bg-emerald-50 border-emerald-100",
    text: "text-emerald-800",
    textHe: "text-emerald-600",
    href: "/teacher/flashcards",
    countKey: "flashcards" as const,
    unit: "слов",
  },
  {
    label: "Чтение",
    labelHe: "קריאה",
    emoji: "📖",
    bg: "bg-amber-50 border-amber-100",
    text: "text-amber-800",
    textHe: "text-amber-600",
    href: "/teacher/materials/list?type=reading",
    countKey: "reading" as const,
    unit: "фраз",
  },
  {
    label: "Разговор",
    labelHe: "שיחה",
    emoji: "💬",
    bg: "bg-rose-50 border-rose-100",
    text: "text-rose-800",
    textHe: "text-rose-600",
    href: "/teacher/materials/list?type=conversation",
    countKey: "conversation" as const,
    unit: "заданий",
  },
  {
    label: "Грамматика",
    labelHe: "דקדוק",
    emoji: "📝",
    bg: "bg-violet-50 border-violet-100",
    text: "text-violet-800",
    textHe: "text-violet-600",
    href: "/teacher/materials/list?type=grammar",
    countKey: "grammar" as const,
    unit: "разборов",
  },
  {
    label: "Мини-тесты",
    labelHe: "בחנים",
    emoji: "⭐",
    bg: "bg-sky-50 border-sky-100",
    text: "text-sky-800",
    textHe: "text-sky-600",
    href: "/teacher/diagnostics",
    countKey: "tests" as const,
    unit: "тестов",
  },
  {
    label: "Домашние задания",
    labelHe: "שיעורי בית",
    emoji: "🏠",
    bg: "bg-orange-50 border-orange-100",
    text: "text-orange-800",
    textHe: "text-orange-600",
    href: "/teacher/homework",
    countKey: "homework" as const,
    unit: "заданий",
  },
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
  const [flashcardCount, materialCount, homeworkCount] = await Promise.all([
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
    <div className="p-5 max-w-2xl mx-auto space-y-6 pb-10">
      <div className="pt-1">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Библиотека</h1>
        <p className="text-sm text-muted-foreground mt-1">Выбери, что потренировать на уроке.</p>
      </div>

      {/* Мои материалы — teacher's uploaded files */}
      <Link
        href="/teacher/materials/list"
        className="flex items-center gap-4 p-4 bg-white border rounded-2xl shadow-sm hover:shadow-md transition-all group"
      >
        <div className="w-11 h-11 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
          <Folder className="h-5 w-5 text-emerald-600" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-foreground">Мои материалы</p>
          <p className="text-sm text-muted-foreground">Файлы, ссылки и тексты преподавателя</p>
        </div>
        <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-foreground transition-colors shrink-0" />
      </Link>

      {/* 6 category tiles */}
      <div className="grid grid-cols-2 gap-3">
        {CATEGORIES.map((cat) => (
          <Link
            key={cat.label}
            href={cat.href}
            className={`rounded-2xl border p-4 ${cat.bg} hover:shadow-sm transition-all group`}
          >
            <p className={`text-[11px] font-medium mb-1 ${cat.textHe}`} dir="rtl">
              {cat.labelHe}
            </p>
            <div className="flex items-end justify-between gap-2">
              <div>
                <p className={`font-bold text-base leading-tight ${cat.text}`}>{cat.label}</p>
                {counts[cat.countKey] > 0 && (
                  <p className={`text-xs mt-0.5 ${cat.text} opacity-80`}>
                    {counts[cat.countKey]} {cat.unit}
                  </p>
                )}
              </div>
              <span className="text-2xl select-none group-hover:scale-110 transition-transform origin-bottom-right">
                {cat.emoji}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
