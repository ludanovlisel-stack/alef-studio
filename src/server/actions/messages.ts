"use server"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { z } from "zod"
import { after } from "next/server"
import { notifyUser, quote, teacherUserIdOf } from "@/server/services/notify"
import { attachmentLabel, type AttachmentView } from "@/lib/attachments"
import { freeAttachmentCount, linkAttachments, toAttachmentView } from "@/server/services/attachments"

// The chat between a student and their teacher. Each side sees only its own threads.

export interface ChatMessage { id: string; text: string; fromTeacher: boolean; createdAt: string; attachments: AttachmentView[] }

// Empty text is allowed when the message carries a photo, file or voice recording
const textSchema = z.string().trim().max(4000, "Слишком длинное сообщение")
const THREAD_SIZE = 200

async function viewer() {
  const session = await auth()
  const user = session?.user
  if (!user) return null
  if (user.role === "STUDENT") {
    const student = await db.studentProfile.findUnique({ where: { userId: user.id }, select: { id: true } })
    return student ? { role: "student" as const, userId: user.id, studentId: student.id } : null
  }
  if (user.role === "TEACHER") {
    const teacher = await db.teacherProfile.findUnique({ where: { userId: user.id }, select: { id: true } })
    return teacher ? { role: "teacher" as const, userId: user.id, teacherId: teacher.id } : null
  }
  return null
}

async function thread(studentId: string, readerIsTeacher: boolean): Promise<ChatMessage[]> {
  // Opening the thread marks what the other side wrote as seen
  await db.message.updateMany({
    where: { studentId, fromTeacher: !readerIsTeacher, readAt: null },
    data: { readAt: new Date() },
  })
  const rows = await db.message.findMany({
    where: { studentId },
    orderBy: { createdAt: "desc" },
    take: THREAD_SIZE,
    select: { id: true, text: true, fromTeacher: true, createdAt: true, attachments: { orderBy: { createdAt: "asc" } } },
  })
  return rows.reverse().map((m) => ({ ...m, createdAt: m.createdAt.toISOString(), attachments: m.attachments.map(toAttachmentView) }))
}

/** Who the messages are to; null means the teacher has no such student */
async function teacherStudent(teacherId: string, studentId: string) {
  return db.studentProfile.findFirst({ where: { id: studentId, teacherId }, select: { id: true } })
}

// ── Both sides ───────────────────────────────────────────────────────────────

/** The student's thread with the teacher, or (for the teacher) the thread with one student */
export async function getThread(studentId?: string) {
  const v = await viewer()
  if (!v) return null
  if (v.role === "student") return thread(v.studentId, false)
  if (!studentId || !(await teacherStudent(v.teacherId, studentId))) return null
  return thread(studentId, true)
}

export async function sendMessage(text: string, studentId?: string, attachmentIds?: string[]) {
  const v = await viewer()
  if (!v) return { success: false as const, error: "Нет доступа" }
  const parsed = textSchema.safeParse(text)
  if (!parsed.success) return { success: false as const, error: parsed.error.issues[0]?.message ?? "Ошибка" }

  let target: string
  if (v.role === "student") target = v.studentId
  else {
    if (!studentId || !(await teacherStudent(v.teacherId, studentId))) return { success: false as const, error: "Ученик не найден" }
    target = studentId
  }
  const by = { userId: v.userId, studentId: target }
  if (!parsed.data && !(await freeAttachmentCount(attachmentIds, by))) return { success: false as const, error: "Напишите сообщение" }
  // One notification per burst: none while an earlier message of this side is still unread (10 minutes)
  const fromTeacher = v.role === "teacher"
  const recentUnread = await db.message.count({
    where: { studentId: target, fromTeacher, readAt: null, createdAt: { gt: new Date(Date.now() - 10 * 60_000) } },
  })
  const m = await db.message.create({
    data: { studentId: target, authorId: v.userId, fromTeacher: v.role === "teacher", text: parsed.data },
    select: { id: true, text: true, fromTeacher: true, createdAt: true },
  })
  const attachments = await linkAttachments(attachmentIds, by, { messageId: m.id })
  // What the notification quotes: the text, or what was attached
  const preview = parsed.data ? quote(parsed.data) : quote(attachments.map(attachmentLabel).join(", ") || "Вложение")
  if (!recentUnread) {
    after(async () => {
      const who = await teacherUserIdOf(target)
      if (!who) return
      if (fromTeacher) {
        await notifyUser(who.studentUserId, "messages", `💬 <b>Сообщение от преподавателя</b>\n\n${preview}`, { label: "Ответить на сайте", path: "/student/messages" })
      } else {
        await notifyUser(who.teacherUserId, "messages", `💬 <b>${quote(who.studentName, 80)}</b> написал(а):\n\n${preview}`, { label: "Ответить на сайте", path: `/teacher/messages?s=${target}` })
      }
    })
  }
  return { success: true as const, message: { ...m, createdAt: m.createdAt.toISOString(), attachments } satisfies ChatMessage }
}

/** Messages the other side wrote that this user has not opened yet */
export async function getUnreadMessageCount() {
  const v = await viewer()
  if (!v) return 0
  if (v.role === "student") return db.message.count({ where: { studentId: v.studentId, fromTeacher: true, readAt: null } })
  return db.message.count({ where: { fromTeacher: false, readAt: null, student: { teacherId: v.teacherId } } })
}

// ── Teacher: the list of chats ───────────────────────────────────────────────

export interface Conversation {
  studentId: string
  name: string
  lastText: string | null
  lastFromTeacher: boolean
  lastAt: string | null
  unread: number
}

/** Every active student, those with recent messages first */
export async function getConversations(): Promise<Conversation[]> {
  const v = await viewer()
  if (!v || v.role !== "teacher") return []
  const students = await db.studentProfile.findMany({
    where: { teacherId: v.teacherId, archivedAt: null },
    select: {
      id: true, firstName: true, lastName: true,
      messages: { orderBy: { createdAt: "desc" }, take: 1, select: { text: true, fromTeacher: true, createdAt: true, _count: { select: { attachments: true } } } },
      _count: { select: { messages: { where: { fromTeacher: false, readAt: null } } } },
    },
  })
  return students
    .map((s) => {
      const last = s.messages[0]
      return {
        studentId: s.id,
        name: `${s.firstName} ${s.lastName}`.trim(),
        lastText: last ? (last.text || (last._count.attachments ? "📎 Вложение" : "")).slice(0, 120) : null,
        lastFromTeacher: last?.fromTeacher ?? false,
        lastAt: last ? last.createdAt.toISOString() : null,
        unread: s._count.messages,
      }
    })
    .sort((a, b) => (b.lastAt ?? "").localeCompare(a.lastAt ?? "") || a.name.localeCompare(b.name, "ru"))
}
