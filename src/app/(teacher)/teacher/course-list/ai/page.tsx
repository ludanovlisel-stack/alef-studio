// Planning a course with the AI runs inside a server action on this page
export const maxDuration = 120

import Link from "next/link"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { CourseAiWizard } from "@/components/teacher/CourseAiWizard"

export const metadata = { title: "Создать курс с ИИ" }

export default async function CourseAiPage() {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")
  return (
    <div className="mx-auto max-w-4xl px-5 py-6 sm:px-8 sm:py-8">
      <Link href="/teacher/course-list" className="text-sm font-medium text-ink-2 underline underline-offset-2">← Курсы</Link>
      <h1 className="mt-3 text-[28px] font-normal tracking-[-0.035em] text-ink">Создать курс с ИИ</h1>
      <p className="mt-1 max-w-2xl text-sm text-ink-2">
        Выберите уровень — ИИ предложит план уроков. Поправьте план (названия, порядок, лишнее уберите), и уроки по 60 минут
        создадутся в фоне. Все уроки будут вашими: их можно править и проверять кнопкой «Проверить иврит».
      </p>
      <div className="mt-6"><CourseAiWizard /></div>
    </div>
  )
}
