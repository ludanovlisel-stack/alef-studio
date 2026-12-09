export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { getConversations } from "@/server/actions/messages"
import { MessagesWorkspace } from "@/components/messages/MessagesWorkspace"

export const metadata = { title: "Сообщения" }

interface Props { searchParams: Promise<{ s?: string }> }

export default async function TeacherMessagesPage({ searchParams }: Props) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const [conversations, me] = await Promise.all([
    getConversations(),
    db.user.findUnique({ where: { id: session.user.id }, select: { name: true } }),
  ])
  const { s } = await searchParams
  const selected = conversations.find((c) => c.studentId === s)?.studentId ?? null

  return (
    <div className="flex h-full min-h-[calc(100dvh-8rem)] flex-col p-4 sm:p-6 md:min-h-0">
      <div className="mb-4">
        <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Сообщения</h1>
        <p className="text-small text-muted-foreground mt-1">Переписка с учениками</p>
      </div>
      <MessagesWorkspace
        conversations={conversations}
        selected={selected}
        myInitial={(me?.name ?? "П").trim()[0]?.toUpperCase() ?? "П"}
      />
    </div>
  )
}
