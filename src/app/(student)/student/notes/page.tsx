export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { cn, formatDate } from "@/lib/utils"
import { BookOpen, FileText, Pin } from "lucide-react"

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
    <div className="mx-auto max-w-3xl space-y-6 px-5 py-6 sm:px-8 sm:py-8">
      <div>
        <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Мои заметки</h1>
        <p className="mt-1 text-small text-lx-muted">Заметки и материалы от преподавателя</p>
      </div>

      {notes.length === 0 ? (
        <div className="lx-glass py-16 text-center">
          <FileText className="mx-auto mb-4 h-12 w-12 text-lx-sand/50" strokeWidth={1.2} />
          <p className="text-lx-text">Заметок пока нет</p>
          <p className="mt-1 text-small text-lx-muted">Здесь появятся материалы от преподавателя</p>
        </div>
      ) : (
        <div className="space-y-6">
          {sharedFromTeacher.length > 0 && (
            <section>
              <p role="heading" aria-level={2} className="mb-3 text-label font-semibold uppercase tracking-[0.16em] text-lx-sand/80">От преподавателя</p>
              <div className="grid gap-4 sm:grid-cols-2">
                {sharedFromTeacher.map((note) => (
                  <NoteCard key={note.id} note={note} fromTeacher />
                ))}
              </div>
            </section>
          )}

          {myNotes.length > 0 && (
            <section>
              <p role="heading" aria-level={2} className="mb-3 text-label font-semibold uppercase tracking-[0.16em] text-lx-sand/80">Мои заметки</p>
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

/** A note from the teacher is a paper sheet pinned to the page (as in the lesson); the student's own notes are glass */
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
    <div className={cn(
      "relative p-4",
      fromTeacher
        ? "rounded-card bg-[linear-gradient(160deg,#fbf1de,#efdcbb)] pt-5 text-[#1d3b39] shadow-[0_14px_30px_rgba(2,16,19,0.35)]"
        : "lx-glass text-lx-text",
    )}>
      {fromTeacher && <Pin aria-hidden="true" className="absolute -top-2 start-5 h-5 w-5 rotate-12 fill-lx-coral text-[#a45f55]" />}
      <div className="mb-2 flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {note.title && <h3 className={cn("text-title leading-tight", fromTeacher ? "text-[#1d3b39]" : "text-lx-text")}>{note.title}</h3>}
          {note.tags.map((tag) => (
            <span key={tag} className={cn("rounded-full px-2 py-0.5 text-label font-semibold", fromTeacher ? "bg-[rgba(29,59,57,0.1)]" : "bg-lx-cream/10 text-lx-cream")}>{tag}</span>
          ))}
        </div>
        <span className={cn("shrink-0 text-label", fromTeacher ? "text-[#1d3b39]/60" : "text-lx-muted")}>{formatDate(note.updatedAt)}</span>
      </div>
      {note.lessonId && (
        <div className={cn("mb-2 flex items-center gap-1 text-label", fromTeacher ? "text-[#1d3b39]/70" : "text-lx-muted")}>
          <BookOpen className="h-3 w-3" /> К уроку
        </div>
      )}
      <p className="whitespace-pre-wrap text-small leading-relaxed" dir="auto">{note.content}</p>
    </div>
  )
}
