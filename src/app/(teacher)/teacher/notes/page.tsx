export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { NotesList } from "@/components/notes/NotesList"

export const metadata = { title: "Заметки" }

export default async function NotesPage() {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) redirect("/teacher")

  const [notes, students] = await Promise.all([
    db.note.findMany({
      where: { authorId: session.user.id, deletedAt: null },
      include: { student: { select: { firstName: true, lastName: true } } },
      orderBy: { createdAt: "desc" },
    }),
    db.studentProfile.findMany({
      where: { teacherId: teacher.id, archivedAt: null },
      select: { id: true, firstName: true, lastName: true },
      orderBy: { firstName: "asc" },
    }),
  ])

  const serializedNotes = notes.map((n) => ({
    ...n,
    createdAt: n.createdAt.toISOString(),
    updatedAt: n.updatedAt.toISOString(),
    deletedAt: n.deletedAt?.toISOString() ?? null,
  }))

  return <NotesList initialNotes={serializedNotes} students={students} />
}
