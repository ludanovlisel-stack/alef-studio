import { db } from "@/server/db"
import { generateJson } from "@/lib/ai-json"
import { getLevelLabel } from "@/lib/utils"
import { LEVEL_DESC } from "@/server/services/lesson-builder"

// A programme put together for one student: the teacher writes what they need, the AI picks the teacher's
// ready lessons from every course and puts them in order; a topic with no ready lesson becomes a «new lesson»
// line that the site writes only if she keeps it. The AI sees the teacher's words, the level and the list
// of her lessons — never the student's name or any other data about them.

export interface ProgramItem {
  /** A ready lesson; absent for a lesson still to be written */
  lessonId?: string
  title: string
  /** What a new lesson must teach (also shown for ready lessons when known) */
  topic: string
  level: string
  /** Where a ready lesson comes from: «Курс · урок 3» */
  source?: string
  /** Why it is here, in a few words */
  why?: string
  /** The student has already passed it */
  passed?: boolean
}

type Meta = { topic?: string }

/** The teacher's published lessons, with their course and place in it */
export async function teacherLibrary(authorId: string) {
  const lessons = await db.lesson.findMany({
    where: { authorId, status: "PUBLISHED", deletedAt: null },
    select: {
      id: true, titleRu: true, descriptionRu: true, level: true, metadata: true,
      coursePositions: { where: { course: { deletedAt: null } }, take: 1, select: { position: true, course: { select: { titleRu: true } } } },
    },
  })
  const order = ["ZERO", "ALEF", "ALEF_PLUS", "BET", "GIMEL", "DALET", "HE", "YAEL"]
  return lessons
    .map((l) => {
      const cp = l.coursePositions[0]
      const topic = ((l.metadata ?? {}) as Meta).topic || l.descriptionRu || ""
      return {
        id: l.id, title: l.titleRu, level: l.level as string, topic: topic.replace(/\s+/g, " ").slice(0, 220),
        course: cp?.course.titleRu ?? null, position: cp ? cp.position + 1 : null,
      }
    })
    .sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level)
      || (a.course ?? "яя").localeCompare(b.course ?? "яя") || (a.position ?? 0) - (b.position ?? 0))
}

const PICK_SCHEMA = {
  type: "object", additionalProperties: false, required: ["items"],
  properties: {
    items: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: ["n", "title", "topic", "why"],
        properties: { n: { type: "integer" }, title: { type: "string" }, topic: { type: "string" }, why: { type: "string" } },
      },
    },
  },
}

export async function suggestProgram(opts: { authorId: string; level: string; needs: string; count: number; passed: Set<string> }): Promise<ProgramItem[]> {
  const lib = await teacherLibrary(opts.authorId)
  const lines = lib.map((l, i) =>
    `#${i + 1} [${getLevelLabel(l.level)}]${l.course ? ` «${l.course}» ур.${l.position}` : ""} ${l.title}${l.topic ? ` — ${l.topic}` : ""}${opts.passed.has(l.id) ? " (уже пройден учеником)" : ""}`)

  const raw = await generateJson<{ items?: Array<{ n?: number; title?: string; topic?: string; why?: string }> }>({
    model: "claude-sonnet-5-5", maxTokens: 8000, effort: "high", schema: PICK_SCHEMA, label: "student-program",
    prompt: `Ты методист по ивриту для взрослых русскоязычных учеников. Преподавательница собирает личную программу для одного ученика.
Уровень ученика: ${LEVEL_DESC[opts.level] ?? opts.level}.
Что ей нужно пройти с учеником (её слова): ${opts.needs}

Ниже её готовые уроки из всех курсов (номер, уровень, курс и место в нём, название — что даёт урок):
${lines.join("\n") || "(готовых уроков нет)"}

Составь программу примерно из ${opts.count} уроков:
- в первую очередь то, что она назвала; темы идут от простого к сложному, каждый урок опирается на предыдущие; где нужно, добавь урок-основу, без которого тема не пойдёт;
- бери готовые уроки из списка, подходящие по уровню (можно на ступень ниже для повторения основы); n — номер урока из списка;
- если на нужную тему готового урока нет, предложи новый: n = 0, title — короткое название на русском (2–6 слов), topic — 1–2 предложения: какие слова и какое правило он даёт;
- не бери уроки с пометкой «уже пройден учеником», разве что она просит повторение;
- why — 3–8 слов, зачем урок в программе;
- для готового урока title и topic перепиши из списка.
Не используй слово «ивритский».`,
  })

  const seen = new Set<string>()
  const items: ProgramItem[] = []
  for (const it of raw?.items ?? []) {
    const n = Math.round(Number(it.n ?? 0))
    const ready = n >= 1 && n <= lib.length ? lib[n - 1] : null
    if (ready) {
      if (seen.has(ready.id)) continue
      seen.add(ready.id)
      items.push({
        lessonId: ready.id, title: ready.title, topic: ready.topic, level: ready.level,
        source: ready.course ? `${ready.course} · урок ${ready.position}` : "Отдельный урок",
        why: String(it.why ?? "").trim().slice(0, 120), passed: opts.passed.has(ready.id),
      })
    } else {
      const title = String(it.title ?? "").trim().slice(0, 120)
      if (!title) continue
      items.push({ title, topic: String(it.topic ?? "").trim().slice(0, 600), level: opts.level, why: String(it.why ?? "").trim().slice(0, 120) })
    }
  }
  if (!items.length) throw new Error("ИИ не подобрал уроки. Попробуйте описать подробнее.")
  return items.slice(0, 40)
}

/** Puts the list into the student's programme in its order; topics without a lesson become lessons to write */
export async function assignProgram(opts: {
  userId: string; studentId: string; firstName: string; mode: "replace" | "append"; level: string
  items: Array<{ lessonId?: string; title: string; topic: string }>
}) {
  const { studentId, mode, items } = opts
  const level = opts.level as "ALEF"
  const toWrite = items.filter((i) => !i.lessonId)
  // New lessons: an unpublished course of their own, written in the background
  let courseId: string | null = null
  const newIds: string[] = []
  if (toWrite.length) {
    const course = await db.course.create({
      data: {
        slug: `student-${level.toLowerCase().replace("_", "-")}-${Date.now().toString(36)}`,
        titleRu: `Под ученика: ${opts.firstName}`.slice(0, 120),
        descriptionRu: "Уроки, написанные для личной программы ученика", level, isPublished: false,
      },
    })
    courseId = course.id
    for (const [i, l] of toWrite.entries()) {
      const lesson = await db.lesson.create({
        data: {
          titleRu: l.title, level, durationMinutes: 60, status: "DRAFT", authorId: opts.userId, aiGenerated: true,
          metadata: { genStatus: "pending", topic: l.topic || l.title, courseId: course.id, position: i + 1, total: toWrite.length } as never,
        },
      })
      await db.lessonCoursePosition.create({ data: { courseId: course.id, lessonId: lesson.id, position: i } })
      newIds.push(lesson.id)
    }
  }
  let n = 0
  const ordered = items.map((i) => i.lessonId ?? newIds[n++])

  await db.$transaction(async (tx) => {
    if (mode === "replace") {
      await tx.enrollment.updateMany({ where: { studentId, isActive: true }, data: { isActive: false } })
    }
    const last = await tx.lessonAssignment.findFirst({
      where: { studentId, status: { not: "SKIPPED" } }, orderBy: { position: "desc" }, select: { position: true },
    })
    let position = last?.position ?? 0
    for (const lessonId of ordered) {
      position++
      const existing = await tx.lessonAssignment.findFirst({ where: { lessonId, studentId }, orderBy: { assignedAt: "asc" } })
      if (!existing) {
        await tx.lessonAssignment.create({ data: { lessonId, studentId, position } })
      } else if (existing.status === "SKIPPED") {
        // A lesson taken out earlier comes back with the student's results in it
        await tx.lessonAssignment.update({
          where: { id: existing.id },
          data: { position, status: existing.completedAt ? "COMPLETED" : existing.startedAt ? "IN_PROGRESS" : "PENDING" },
        })
      } else if (existing.status === "PENDING" && !existing.startedAt) {
        // Not opened yet: it counts as given today, so classes from before do not open it (see lesson-access)
        await tx.lessonAssignment.update({ where: { id: existing.id }, data: { position, assignedAt: new Date() } })
      } else {
        await tx.lessonAssignment.update({ where: { id: existing.id }, data: { position } })
      }
    }
  }, { maxWait: 20_000, timeout: 60_000 })

  return { courseId, assigned: ordered.length, writing: newIds.length }
}
