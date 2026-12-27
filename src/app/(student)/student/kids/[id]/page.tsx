export const dynamic = "force-dynamic"

import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { newSessionId } from "@/lib/practice"
import { buildGameFor, toKidsLessonData } from "@/server/services/kids"
import { KidsLessonPlayer } from "@/components/kids/KidsLessonPlayer"
import { KidsPlay } from "@/components/kids/play/KidsPlay"

export default async function KidsLessonPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user) redirect("/login")
  const { id } = await params
  const [row, student] = await Promise.all([
    db.kidsLesson.findUnique({ where: { id } }),
    db.studentProfile.findUnique({ where: { userId: session.user.id }, select: { kidAge: true } }),
  ])
  if (!row || !row.isActive) notFound()
  const lesson = toKidsLessonData(row)
  if (lesson.play) return <KidsPlay key={id} lessonId={id} play={lesson.play.play} audio={lesson.play.audio} older={!!student && student.kidAge !== "young"} backHref={student?.kidAge === "teen" ? "/student/missions" : "/student/kids"} />
  const older = student?.kidAge === "older"
  // A new random game on every visit (and on "Ещё раз", which refreshes the page)
  return <KidsLessonPlayer key={newSessionId()} lesson={lesson} game={buildGameFor(lesson, older)} older={older} />
}
