export const dynamic = "force-dynamic"

import { AppShell } from "@/components/layout/AppShell"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { ChatThread } from "@/components/messages/ChatThread"
import { MessagesSquare } from "lucide-react"


export default async function StudentMessagesPage() {
  const demo = await db.studentProfile.findFirst({ where: { isKid: false, archivedAt: null, lessonAssignments: { some: { status: "COMPLETED" } } }, orderBy: [{ teacher: { isDemo: "desc" } }], select: { userId: true } })
  const session = { user: { id: demo!.userId, role: "STUDENT" } }

  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
    select: { firstName: true, teacher: { select: { user: { select: { name: true } } } } },
  })
  if (!student) redirect("/student/setup")

  const teacherName = student.teacher.user.name ?? "Преподаватель"
  return (<AppShell role="student" displayName="Демо">
    <div className="mx-auto flex h-full min-h-[calc(100dvh-8rem)] max-w-3xl flex-col px-4 py-6 sm:px-8 sm:py-8 md:min-h-0">
      <header className="mb-5 flex items-center gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[rgba(246,230,204,0.25)] bg-[rgba(4,31,36,0.45)]">
          <MessagesSquare className="h-7 w-7 text-lx-sand drop-shadow-[0_0_8px_rgba(223,189,145,0.4)]" strokeWidth={1.4} />
        </span>
        <div className="min-w-0">
          <h1 className="text-[36px] leading-tight text-lx-text sm:text-[42px]">Сообщения</h1>
          <p className="mt-1.5 text-sm text-lx-muted">Переписка с преподавателем · {teacherName}</p>
        </div>
      </header>
      <ChatThread
        viewerIsTeacher={false}
        myInitial={student.firstName.trim()[0]?.toUpperCase() ?? "Я"}
        otherInitial={teacherName.trim()[0]?.toUpperCase() ?? "П"}
        emptyText="Здесь можно задать преподавателю вопрос по урокам или домашнему заданию."
        placeholder="Написать преподавателю…"
        className="lx-glass lx-rim flex-1 min-h-[320px] p-4 sm:p-5"
      />
    </div></AppShell>
  )
}
