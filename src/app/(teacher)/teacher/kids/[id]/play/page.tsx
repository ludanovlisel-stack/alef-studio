export const dynamic = "force-dynamic"

import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { cn } from "@/lib/utils"
import { newSessionId } from "@/lib/practice"
import { buildGameFor, toKidsLessonData } from "@/server/services/kids"
import { KidsLessonPlayer } from "@/components/kids/KidsLessonPlayer"
import { KidsPlay } from "@/components/kids/play/KidsPlay"

export const metadata = { title: "Проверка детского урока" }

/** The teacher plays the lesson exactly as a child of the chosen age sees it; no stars are saved */
export default async function PlayKidsLessonPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ age?: string }> }) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")
  const [{ id }, { age }] = await Promise.all([params, searchParams])
  const row = await db.kidsLesson.findUnique({ where: { id } })
  if (!row) notFound()
  const lesson = toKidsLessonData(row)
  const older = age === "older"
  const tab = (value: "young" | "older", label: string) => (
    <Link
      href={`/teacher/kids/${id}/play${value === "older" ? "?age=older" : ""}`}
      aria-current={older === (value === "older") ? "page" : undefined}
      className={cn(
        "inline-flex h-9 items-center rounded-full px-4 text-sm font-medium",
        older === (value === "older") ? "lx-btn-sand" : "lx-btn-ghost",
      )}
    >
      {label}
    </Link>
  )
  return (
    <div className="min-h-full">
      <div className="flex flex-wrap items-center justify-center gap-2 px-4 pt-4">
        <span className="text-sm text-ink-2">Как видит ребёнок:</span>
        {tab("young", "ещё не читает")}
        {tab("older", "уже читает")}
      </div>
      {lesson.play
        // the painted scene stays inside the page, beside the teacher's menu
        ? <div className="mt-4 [contain:paint]"><KidsPlay key={age ?? ""} play={lesson.play.play} audio={lesson.play.audio} older={older} backHref="/teacher/kids" /></div>
        : <KidsLessonPlayer key={newSessionId()} lesson={lesson} game={buildGameFor(lesson, older)} older={older} preview backHref="/teacher/kids" />}
    </div>
  )
}
