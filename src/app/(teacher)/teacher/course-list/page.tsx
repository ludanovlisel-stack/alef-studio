export const dynamic = "force-dynamic"

import Link from "next/link"
import { redirect } from "next/navigation"
import { Plus, Sparkles } from "lucide-react"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { cn, getLevelLabel, HEBREW_LEVELS } from "@/lib/utils"
import { courseGenProgress } from "@/server/services/lesson-builder"

export const metadata = { title: "Курсы" }

export default async function CourseListPage() {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")
  const courses = await db.course.findMany({
    where: { deletedAt: null },
    include: { lessons: { include: { lesson: { select: { metadata: true, status: true } } } }, _count: { select: { enrollments: true } } },
  })
  courses.sort((a, b) => HEBREW_LEVELS.indexOf(a.level as never) - HEBREW_LEVELS.indexOf(b.level as never) || a.createdAt.getTime() - b.createdAt.getTime())

  return (
    <div className="mx-auto max-w-4xl px-5 py-6 sm:px-8 sm:py-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Курсы</h1>
          <p className="mt-1 max-w-2xl text-small text-ink-2">
            Курс — это уроки в определённом порядке. Ученик, записанный на курс, видит его уроки в своей программе.
            В курс можно собрать свои уроки или создать целый курс с ИИ.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/teacher/course-list/ai" className="ds-press inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-small font-medium text-white hover:bg-ink-hover">
            <Sparkles className="h-4 w-4" /> Создать курс с ИИ
          </Link>
          <Link href="/teacher/courses/new" className="ds-press inline-flex h-11 items-center gap-2 rounded-full border border-line px-5 text-small font-medium text-ink hover:bg-neutral-soft">
            <Plus className="h-4 w-4" /> Курс из своих уроков
          </Link>
        </div>
      </div>

      <ul className="mt-6 divide-y divide-neutral-soft rounded-card border border-line px-4">
        {courses.length === 0 && <li className="py-6 text-center text-small text-ink-2">Курсов пока нет.</li>}
        {courses.map((c) => {
          const gen = courseGenProgress(c.lessons.map((p) => p.lesson))
          return (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-small font-medium text-ink">
                  <span className="me-2 rounded-full bg-neutral-soft px-2 py-0.5 text-label">{getLevelLabel(c.level, "ru")}</span>
                  {c.titleRu}
                </p>
                <p className={cn("mt-0.5 text-label", gen.waiting ? "text-amber-700" : "text-ink-2")}>
                  {c.lessons.length} уроков · {c.isPublished ? "опубликован" : "скрыт от учеников"} · учеников {c._count.enrollments}
                  {gen.waiting > 0 && ` · ИИ пишет уроки: готово ${gen.done} из ${gen.total}`}
                  {gen.failed > 0 && ` · не удалось создать: ${gen.failed}`}
                </p>
              </div>
              <Link href={`/teacher/courses/${c.id}`} className="ds-press inline-flex h-9 items-center rounded-full border border-line px-4 text-small font-medium text-ink hover:bg-neutral-soft">
                Открыть
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
