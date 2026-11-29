export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { formatDate } from "@/lib/utils"
import { FileText, BookOpen } from "lucide-react"
import { Badge } from "@/components/ui/badge"

export const metadata = { title: "Мои заметки" }

export default async function StudentNotesPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
  })

  if (!student) redirect("/login")

  // Shared notes from teacher + student's own notes
  const notes = await db.note.findMany({
    where: {
      deletedAt: null,
      OR: [
        { studentId: student.id, isShared: true },
        { authorId: session.user.id },
      ],
    },
    include: {
      author: { select: { name: true, email: true, role: true } },
    },
    orderBy: { updatedAt: "desc" },
  })

  const sharedFromTeacher = notes.filter((n) => n.authorId !== session.user.id)
  const myNotes = notes.filter((n) => n.authorId === session.user.id)

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Мои заметки</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Заметки и материалы от преподавателя
        </p>
      </div>

      {notes.length === 0 ? (
        <div className="text-center py-16">
          <FileText className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-30" />
          <p className="text-muted-foreground">Заметок пока нет</p>
          <p className="text-sm text-muted-foreground mt-1">Здесь появятся материалы от преподавателя</p>
        </div>
      ) : (
        <div className="space-y-6">
          {sharedFromTeacher.length > 0 && (
            <section>
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                От преподавателя
              </h2>
              <div className="space-y-3">
                {sharedFromTeacher.map((note) => (
                  <NoteCard key={note.id} note={note} fromTeacher />
                ))}
              </div>
            </section>
          )}

          {myNotes.length > 0 && (
            <section>
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Мои заметки
              </h2>
              <div className="space-y-3">
                {myNotes.map((note) => (
                  <NoteCard key={note.id} note={note} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  )
}

function NoteCard({
  note,
  fromTeacher = false,
}: {
  note: {
    id: string
    title: string | null
    content: string
    type: string
    tags: string[]
    updatedAt: Date
    lessonId: string | null
    author: { name: string | null; email: string; role: string }
  }
  fromTeacher?: boolean
}) {
  return (
    <div className="bg-card border rounded-xl p-4">
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-2 flex-wrap">
          {note.title && (
            <h3 className="font-medium text-foreground text-sm">{note.title}</h3>
          )}
          {fromTeacher && (
            <Badge variant="outline" className="text-xs">от преподавателя</Badge>
          )}
          {note.tags.map((tag) => (
            <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>
          ))}
        </div>
        <span className="text-xs text-muted-foreground shrink-0">
          {formatDate(note.updatedAt)}
        </span>
      </div>
      {note.lessonId && (
        <div className="flex items-center gap-1 text-xs text-muted-foreground mb-2">
          <BookOpen className="w-3 h-3" /> К уроку
        </div>
      )}
      <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">{note.content}</p>
    </div>
  )
}
