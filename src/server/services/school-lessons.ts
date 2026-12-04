import { db } from "@/server/db"
import { generateJson } from "@/lib/ai-json"
import { normalizeTrack } from "@/lib/school-curriculum"
import {
  normalizeSchoolContent, SCHOOL_CORE_SCHEMA, SCHOOL_TEXT_SCHEMA, schoolCorePrompt, schoolTextPrompt, type SchoolLessonData, type SchoolPromptOpts,
} from "@/lib/school-lessons"

export function toSchoolLessonData(r: {
  id: string; title: string; emoji: string; grade: number; bagrut: boolean; track: string | null; topicId: string | null; topic: string
  sortOrder: number; isActive: boolean; content: unknown
}): SchoolLessonData {
  return {
    id: r.id, title: r.title, emoji: r.emoji, grade: r.grade, bagrut: r.bagrut, track: normalizeTrack(r.track), topicId: r.topicId,
    topic: r.topic, sortOrder: r.sortOrder, isActive: r.isActive, content: normalizeSchoolContent(r.content),
  }
}

export async function listSchoolLessons() {
  const rows = await db.schoolLesson.findMany({ orderBy: [{ bagrut: "asc" }, { grade: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }] })
  return rows.map(toSchoolLessonData)
}

/** What one student sees: the lessons of the grade, and the bagrut lessons of the student's system */
export async function schoolLessonsForStudent(student: { schoolGrade: number | null; bagrutTrack: string | null }) {
  const track = normalizeTrack(student.bagrutTrack)
  const or: object[] = []
  if (student.schoolGrade) or.push({ bagrut: false, grade: student.schoolGrade })
  if (track) or.push({ bagrut: true, OR: [{ track: null }, { track }] })
  if (!or.length) return []
  const rows = await db.schoolLesson.findMany({
    where: { isActive: true, OR: or },
    orderBy: [{ bagrut: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
  })
  return rows.map(toSchoolLessonData)
}

/**
 * A whole lesson on one curriculum topic from the model; nothing is saved.
 * Two halves are written at the same time — the explanation with the tasks, and the text with the writing task —
 * so the model's thinking fits the answer and the lesson is ready in a couple of minutes.
 */
export async function generateSchoolLesson(opts: SchoolPromptOpts) {
  const core = (async () => {
    // A thin first half is retried once: without tasks there is no lesson
    for (let attempt = 0; ; attempt++) {
      const raw = await generateJson<Record<string, unknown>>({
        model: "claude-sonnet-5-5",
        maxTokens: 32000,
        effort: "medium",
        schema: SCHOOL_CORE_SCHEMA,
        label: "school-core",
        prompt: schoolCorePrompt(opts),
      })
      const content = normalizeSchoolContent(raw)
      if ((content.intro && content.tasks.length >= 8) || attempt >= 1) {
        return { title: String(raw?.title ?? opts.topic).trim() || opts.topic, emoji: String(raw?.emoji ?? "📘").trim() || "📘", content }
      }
    }
  })()
  // The text is a bonus: the lesson is still usable without it
  const text = generateJson<Record<string, unknown>>({
    model: "claude-sonnet-5-5",
    maxTokens: 32000,
    effort: "medium",
    schema: SCHOOL_TEXT_SCHEMA,
    label: "school-text",
    prompt: schoolTextPrompt(opts),
  }).then((raw) => normalizeSchoolContent(raw)).catch((err) => { console.error("[school] text", err); return null })

  const [a, b] = await Promise.all([core, text])
  if (a.content.tasks.length < 3) throw new Error("ИИ не собрал урок. Попробуйте ещё раз.")
  return { title: a.title, emoji: a.emoji, content: { ...a.content, reading: b?.reading ?? a.content.reading, writing: b?.writing ?? a.content.writing } }
}
