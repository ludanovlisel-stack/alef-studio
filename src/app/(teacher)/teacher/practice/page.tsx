export const dynamic = "force-dynamic"

import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { TeacherPracticeView } from "@/components/teacher/TeacherPracticeView"

export const metadata = { title: "Практика учеников" }

export default async function TeacherPracticePage({ searchParams }: { searchParams: Promise<{ section?: string }> }) {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")
  const { section } = await searchParams
  return <TeacherPracticeView sectionParam={section} />
}
