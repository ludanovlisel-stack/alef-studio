import { db } from "@/server/db"
import { notifyUser, quote } from "@/server/services/notify"

/** Note types a teacher writes for the student to read: «Общая» and «После урока» */
export const SHARED_NOTE_TYPES: string[] = ["SHARED", "POST_LESSON"]

/** Tell the student in Telegram about a note the teacher shared with them */
export async function notifySharedNote(noteId: string, how: "new" | "edited") {
  const n = await db.note.findUnique({
    where: { id: noteId },
    select: { title: true, content: true, isShared: true, deletedAt: true, student: { select: { userId: true } } },
  })
  if (!n?.isShared || n.deletedAt || !n.student) return
  const head = how === "new" ? "🗒 <b>Новая заметка от преподавателя</b>" : "🗒 <b>Преподаватель изменил заметку</b>"
  await notifyUser(n.student.userId, "messages", `${head}${n.title ? `\n<b>${quote(n.title, 120)}</b>` : ""}\n\n${quote(n.content, 500)}`, { label: "Мои заметки", path: "/student/notes" })
}

/** Tell the student in Telegram about the teacher's note to a class in the calendar */
export async function notifyEventNote(eventId: string) {
  const e = await db.calendarEvent.findUnique({
    where: { id: eventId },
    select: { title: true, startAt: true, teacherNote: true, status: true, student: { select: { userId: true } } },
  })
  if (!e?.teacherNote?.trim() || e.status === "CANCELLED") return
  const when = e.startAt.toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" })
  await notifyUser(e.student.userId, "messages", `🗓 <b>Заметка к занятию ${when}</b>\n${quote(e.title, 120)}\n\n${quote(e.teacherNote, 500)}`, { label: "Календарь", path: "/student/calendar" })
}
