import { db } from "@/server/db"
import { studentLessonAccess } from "@/server/services/lesson-access"
import type { Prisma } from "@prisma/client"
import { HEBREW_LEVELS } from "@/lib/utils"
import {
  DEFAULT_PRACTICE_AUTO, isGrammarExercise, isPracticeTaskSection, uniqueBy,
  type PracticeAutoSettings, type PracticeTaskSection, type PracticeWord,
} from "@/lib/practice"
import { withShuffledOptions } from "@/lib/shuffle"
import type { ExerciseData } from "@/types/exercise"

const MIN_WORDS = 8
const MIN_EXERCISES = 10
const MIN_GRAMMAR = 20

// AI flashcards append the reading in brackets to the example translation: keep only the translation
const cleanRu = (s: string | null) => s?.replace(/\s*\([^)]*\)\s*$/, "").trim() || null

// Cards for single letters or vowel signs, or with a long explanation instead of a translation, make poor quiz items
const HE_LETTER = /[א-ת]/g
function isPracticeWord(c: { wordHe: string; translationRu: string }) {
  const t = c.translationRu.trim()
  return (c.wordHe.match(HE_LETTER)?.length ?? 0) >= 2 && t.length <= 40 && !/ — |\.\s/.test(t)
}

export const PRACTICE_AUTO_KEY = "practice-auto"

/** Which practice sections mix in automatic tasks (all of them unless the teacher switched some off) */
export async function getPracticeAutoSettings(): Promise<PracticeAutoSettings> {
  const row = await db.siteSettings.findUnique({ where: { key: PRACTICE_AUTO_KEY } })
  return { ...DEFAULT_PRACTICE_AUTO, ...(row?.value as Partial<PracticeAutoSettings> | null) }
}

type ExerciseRow = {
  id: string; lessonId: string | null; type: string; level: string; titleRu: string | null; instructions: string | null
  content: unknown; correctAnswer: unknown; explanation: string | null; sortOrder: number; practiceSection?: string | null
}

function toExerciseData(r: ExerciseRow): ExerciseData {
  return {
    id: r.id,
    lessonId: r.lessonId,
    type: r.type as ExerciseData["type"],
    level: r.level,
    titleRu: r.titleRu,
    instructions: r.instructions,
    content: withShuffledOptions(r.content) as never,
    correctAnswer: r.correctAnswer as never,
    explanation: r.explanation,
    sortOrder: r.sortOrder,
    practiceSection: r.practiceSection ?? null,
  }
}

/** Words, lesson exercises and open homework of one student, for the practice sections */
export async function getPracticeData(userId: string, { withExercises = true } = {}) {
  const profile = await db.studentProfile.findUnique({
    where: { userId },
    select: {
      id: true,
      currentLevel: true,
      lessonAssignments: { where: { status: { not: "SKIPPED" } }, select: { lessonId: true } },
      enrollments: {
        where: { isActive: true, course: { deletedAt: null, isPublished: true } },
        select: { course: { select: { lessons: { select: { lessonId: true } } } } },
      },
    },
  })
  if (!profile) return null

  // Words and exercises come only from lessons already open to the student (see lesson-access):
  // a lesson that opens on a later class keeps its content until then
  const access = await studentLessonAccess(profile.id)
  const programme = new Set([
    ...profile.lessonAssignments.map((a) => a.lessonId),
    ...profile.enrollments.flatMap((e) => e.course.lessons.map((l) => l.lessonId)),
    ...access.order,
  ])
  const lessonIds = [...programme].filter((id) => access.open.has(id))
  const closed = [...programme].filter((id) => !access.open.has(id))
  const ownLesson = { id: { in: lessonIds }, deletedAt: null }
  // Before the first lessons there is still something to practise: published material up to the student's level
  // Levels end at HE; an old YAEL value counts as HE
  const studentLevel = profile.currentLevel === "YAEL" ? "HE" : (profile.currentLevel ?? "ZERO")
  const levels = HEBREW_LEVELS.slice(0, Math.max(1, HEBREW_LEVELS.indexOf(studentLevel) + 1))
  // Lessons of the test (demo) teacher are for the tester only: real students never practise them
  const demoAuthors = (await db.teacherProfile.findMany({ where: { isDemo: true }, select: { userId: true } })).map((t) => t.userId)
  const notDemo: Prisma.LessonWhereInput = demoAuthors.length ? { OR: [{ authorId: null }, { authorId: { notIn: demoAuthors } }] } : {}
  // …but never a lesson of the student's own programme that has not opened yet
  const levelLesson: Prisma.LessonWhereInput = {
    deletedAt: null, status: "PUBLISHED", level: { in: [...levels] }, ...notDemo,
    // …nor a lesson of a course the teacher keeps hidden
    coursePositions: { none: { course: { isPublished: false, deletedAt: null } } },
    ...(closed.length ? { id: { notIn: closed } } : {}),
  }

  const cardSelect = { wordHe: true, wordHeVowels: true, translationRu: true, exampleHe: true, exampleRu: true } as const
  const exSelect = {
    id: true, lessonId: true, type: true, level: true, titleRu: true, instructions: true,
    content: true, correctAnswer: true, explanation: true, sortOrder: true,
  } as const
  const findCards = (lesson: Prisma.LessonWhereInput, take: number) => db.flashcard.findMany({ where: { isActive: true, lesson }, select: cardSelect, take })
  const findRows = (lesson: Prisma.LessonWhereInput, take: number) =>
    withExercises ? db.exercise.findMany({ where: { isActive: true, lesson }, select: exSelect, take }) : Promise.resolve([])

  // Independent queries run together: the page waits for one round trip instead of several
  let [cards, rows] = await Promise.all([findCards(ownLesson, 400), findRows(ownLesson, 400)])
  const [moreCards, moreRows, homeworkOpen, ownRows, auto] = await Promise.all([
    cards.length < MIN_WORDS ? findCards(levelLesson, 200) : Promise.resolve([]),
    withExercises && rows.length < MIN_EXERCISES ? findRows(levelLesson, 200) : Promise.resolve([]),
    db.homeworkAssignment.count({
      where: { studentId: profile.id, status: { in: ["NOT_STARTED", "IN_PROGRESS", "NEEDS_REVISION"] } },
    }),
    // The teacher's own practice tasks, up to the student's level
    withExercises
      ? db.exercise.findMany({
          where: {
            isActive: true, practiceSection: { not: null }, level: { in: [...levels] },
            AND: [
              ...(demoAuthors.length ? [{ OR: [{ lessonId: null }, { lesson: notDemo }] }] : []),
              // A task tied to a lesson of the programme waits until that lesson opens
              ...(closed.length ? [{ OR: [{ lessonId: null }, { lessonId: { notIn: closed } }] }] : []),
            ],
          },
          select: { ...exSelect, practiceSection: true },
          orderBy: { createdAt: "asc" },
        })
      : Promise.resolve([]),
    getPracticeAutoSettings(),
  ])
  cards = [...cards, ...moreCards]
  rows = uniqueBy([...rows, ...moreRows], (r) => r.id)

  const words: PracticeWord[] = uniqueBy(
    cards.filter(isPracticeWord).map((c) => ({
      he: c.wordHeVowels?.trim() || c.wordHe.trim(),
      plain: c.wordHe.trim(),
      ru: c.translationRu.trim(),
      exHe: c.exampleHe?.trim() || null,
      exRu: cleanRu(c.exampleRu),
    })),
    (w) => w.he,
  )

  const exercises: ExerciseData[] = rows.map(toExerciseData)

  const own: Partial<Record<PracticeTaskSection, ExerciseData[]>> = {}
  for (const r of ownRows) {
    if (isPracticeTaskSection(r.practiceSection)) (own[r.practiceSection] ??= []).push(toExerciseData(r))
  }

  // Grammar draws on the student's own lessons first; when they hold few rule exercises,
  // published lessons of the student's level (and the one below) add more, so each set differs
  let grammarExercises = exercises.filter(isGrammarExercise)
  if (withExercises && grammarExercises.length < MIN_GRAMMAR) {
    const extra = await db.exercise.findMany({
      where: { isActive: true, lesson: { deletedAt: null, status: "PUBLISHED", level: { in: levels.slice(-2) }, ...notDemo } },
      select: exSelect,
      take: 800,
    })
    grammarExercises = uniqueBy([...grammarExercises, ...extra.map(toExerciseData).filter(isGrammarExercise)], (e) => e.id)
  }

  return { words, exercises, grammarExercises, own, auto, homeworkOpen }
}
