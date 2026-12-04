export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { ChatThread } from "@/components/messages/ChatThread"

export const metadata = { title: "Сообщения" }

export default async function StudentMessagesPage() {
  const session = await auth()
  if (session?.user?.role !== "STUDENT") redirect("/login")

  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { firstName: true, teacher: { select: { user: { select: { name: true } } } } },
  })
  if (!student) redirect("/student/setup")

  const teacherName = student.teacher.user.name ?? "Преподаватель"
  return (
    <div className="flex h-full min-h-[calc(100dvh-8rem)] flex-col p-4 sm:p-6 max-w-3xl mx-auto md:min-h-0">
      <div className="mb-4">
        <h1 className="text-2xl font-bold text-foreground">Сообщения</h1>
        <p className="text-sm text-muted-foreground mt-1">Переписка с преподавателем · {teacherName}</p>
      </div>
      <ChatThread
        viewerIsTeacher={false}
        myInitial={student.firstName.trim()[0]?.toUpperCase() ?? "Я"}
        otherInitial={teacherName.trim()[0]?.toUpperCase() ?? "П"}
        emptyText="Здесь можно задать преподавателю вопрос по урокам или домашнему заданию."
        placeholder="Написать преподавателю…"
        className="flex-1 min-h-[320px]"
      />
    </div>
  )
}
