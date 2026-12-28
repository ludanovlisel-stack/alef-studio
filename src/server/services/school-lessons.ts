import { db } from "@/server/db"
import { generateJson } from "@/lib/ai-json"
import { normalizeTrack } from "@/lib/school-curriculum"
import {
  normalizeSchoolContent, SCHOOL_CORE_SCHEMA, SCHOOL_TEXT_SCHEMA, schoolCorePrompt, schoolLessonLabel, schoolTextPrompt, type SchoolLessonData, type SchoolPromptOpts,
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

/** The lesson belongs to the student's class or bagrut system, so it is seen without being added by hand */
export function fromStudentClass(l: { bagrut: boolean; grade: number; track: string | null }, student: { schoolGrade: number | null; bagrutTrack: string | null }) {
  const track = normalizeTrack(student.bagrutTrack)
  return l.bagrut ? !!track && (!l.track || l.track === track) : !!student.schoolGrade && l.grade === student.schoolGrade
}

/** The class is named only on the lessons of the student's own class: a teenager need not see that a lesson is from grade 4 */
export function studentLessonLabel(l: SchoolLessonData, student: { schoolGrade: number | null; bagrutTrack: string | null }) {
  return fromStudentClass(l, student) ? schoolLessonLabel(l) : ""
}

/**
 * What one student sees: the lessons the teacher added by hand, the lessons of the grade, and the bagrut lessons of
 * the student's system. A lesson added by hand is a progress row with playedCount 0; it grows when the student takes it.
 */
export async function schoolLessonsForStudent(student: { id: string; schoolGrade: number | null; bagrutTrack: string | null }) {
  const track = normalizeTrack(student.bagrutTrack)
  const or: object[] = [{ progress: { some: { studentId: student.id } } }]
  if (student.schoolGrade) or.push({ bagrut: false, grade: student.schoolGrade })
  if (track) or.push({ bagrut: true, OR: [{ track: null }, { track }] })
  const rows = await db.schoolLesson.findMany({
    where: { isActive: true, OR: or },
    orderBy: [{ bagrut: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
  })
  return rows.map(toSchoolLessonData)
}

/** Adds lessons to the teacher's students one by one; returns what was new for each, for a notification */
export async function giveSchoolLessons(teacherId: string, studentIds: string[], lessonIds: string[]) {
  const [students, lessons] = await Promise.all([
    db.studentProfile.findMany({ where: { id: { in: studentIds.slice(0, 100) }, teacherId }, select: { id: true, userId: true } }),
    db.schoolLesson.findMany({ where: { id: { in: lessonIds.slice(0, 100) }, isActive: true }, select: { id: true, title: true } }),
  ])
  if (!students.length || !lessons.length) return { students, lessons, fresh: [] }
  const had = new Set((await db.schoolLessonProgress.findMany({
    where: { studentId: { in: students.map((s) => s.id) }, lessonId: { in: lessons.map((l) => l.id) } }, select: { studentId: true, lessonId: true },
  })).map((r) => `${r.studentId}|${r.lessonId}`))
  const fresh = students.flatMap((s) => lessons.filter((l) => !had.has(`${s.id}|${l.id}`)).map((l) => ({ studentId: s.id, lessonId: l.id })))
  if (fresh.length) await db.schoolLessonProgress.createMany({ data: fresh, skipDuplicates: true })
  return { students, lessons, fresh }
}

/** Takes an added lesson away while the student has not taken it; false — taken already, the result stays */
export async function takeSchoolLesson(teacherId: string, studentId: string, lessonId: string) {
  return (await db.schoolLessonProgress.deleteMany({ where: { studentId, lessonId, playedCount: 0, student: { teacherId } } })).count > 0
}

/** The school lessons on the student's home screen: how many, how many are taken, and the next one. Null — none */
export async function schoolSummary(student: { id: string; schoolGrade: number | null; bagrutTrack: string | null }) {
  const lessons = await schoolLessonsForStudent(student)
  if (!lessons.length) return null
  const rows = await db.schoolLessonProgress.findMany({ where: { studentId: student.id }, select: { lessonId: true, playedCount: true } })
  const added = new Set(rows.map((r) => r.lessonId)), taken = new Set(rows.filter((r) => r.playedCount > 0).map((r) => r.lessonId))
  const waiting = lessons.filter((l) => !taken.has(l.id))
  // What the teacher picked for this student goes before the rest of the class
  const next = waiting.find((l) => added.has(l.id)) ?? waiting[0] ?? null
  return { total: lessons.length, done: lessons.length - waiting.length, next: next && { id: next.id, title: next.title, label: studentLessonLabel(next, student) } }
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
