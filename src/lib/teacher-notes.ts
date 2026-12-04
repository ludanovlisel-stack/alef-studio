// Notes in a lesson meant for the teacher only (how to run each part, minute by minute, answers to the questions).
// In the stored lesson they are quotes starting with TEACHER_NOTE_PREFIX; older AI lessons wrote the same
// thing as quotes starting with «План практики». Students never receive them.

export const TEACHER_NOTE_PREFIX = "🔒 Для преподавателя"

type Node = { type?: string; text?: string; content?: Node[] }

const plain = (n: Node): string => (n.text ?? "") + (n.content ?? []).map(plain).join("")

export function isTeacherNoteText(text: string) {
  return /^\s*(🔒|для преподавателя|план практики)/i.test(text)
}

export function isTeacherNote(node: Node) {
  return node.type === "blockquote" && isTeacherNoteText(plain(node))
}

/** The lesson as a student gets it: the same document without the teacher's notes */
export function withoutTeacherNotes<T>(content: T): T {
  const doc = content as Node | null
  if (!doc || typeof doc !== "object" || !Array.isArray(doc.content)) return content
  return { ...doc, content: doc.content.filter((n) => !isTeacherNote(n)) } as T
}
