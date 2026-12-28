import bcrypt from "bcryptjs"
import { db } from "@/server/db"

// The tester's cabinet: a separate teacher account (isDemo) with made-up students and copies of a few lessons.
// The real teacher sets its email and password herself; nothing of the real students is visible from it.

const STUDENT_DOMAIN = "alef-demo.test"

const TEST_STUDENTS = [
  { key: "adult", firstName: "Адам", lastName: "Тестовый (взрослый)", level: "ALEF", isKid: false, kidAge: "young", age: 34 },
  { key: "kid-young", firstName: "Мика", lastName: "Тестовая (6–8, не читает)", level: "ZERO", isKid: true, kidAge: "young", age: 6 },
  { key: "kid-older", firstName: "Ноа", lastName: "Тестовый (6–8, читает)", level: "ZERO", isKid: true, kidAge: "older", age: 8 },
  { key: "kid-teen", firstName: "Тали", lastName: "Тестовая (9–12)", level: "ZERO", isKid: true, kidAge: "teen", age: 10 },
] as const

const LEVELS = ["ZERO", "ALEF", "ALEF_PLUS", "BET", "GIMEL", "DALET", "HE"] as const
const LESSONS_PER_LEVEL = 2

/** The tester's sign-in, if one was set up */
export async function testerAccount() {
  const t = await db.teacherProfile.findFirst({
    where: { isDemo: true },
    select: { id: true, user: { select: { id: true, email: true, hashedPassword: true } } },
  })
  return t ? { teacherId: t.id, userId: t.user.id, email: t.user.email, active: !!t.user.hashedPassword } : null
}

/** Create or update the tester's sign-in, then make sure the test students and lessons are there */
export async function setupTester(email: string, password: string, sourceAuthorId: string) {
  const clean = email.trim().toLowerCase()
  const hashedPassword = await bcrypt.hash(password, 12)
  const existing = await testerAccount()

  const taken = await db.user.findFirst({ where: { email: { equals: clean, mode: "insensitive" } }, select: { id: true } })
  if (taken && taken.id !== existing?.userId) {
    // The sign-in is only a name here, no letters are sent: the same mailbox with «+test» works
    const [name, domain] = clean.split("@")
    return { error: `Эта почта уже занята другим аккаунтом на сайте. Впишите, например, ${name}+test@${domain} — письма на неё не нужны.` }
  }

  let teacherId: string
  let userId: string
  if (existing) {
    await db.user.update({ where: { id: existing.userId }, data: { email: clean, hashedPassword, deletedAt: null, sessionVersion: { increment: 1 } } })
    teacherId = existing.teacherId
    userId = existing.userId
  } else {
    const user = await db.user.create({
      data: {
        email: clean,
        name: "Тестовый преподаватель",
        hashedPassword,
        role: "TEACHER",
        teacherProfile: { create: { isDemo: true } },
      },
      include: { teacherProfile: { select: { id: true } } },
    })
    teacherId = user.teacherProfile!.id
    userId = user.id
  }

  await ensureTestStudents(teacherId)
  const copied = await ensureLessonCopies(userId, sourceAuthorId)
  await assignStarterLessons(teacherId, userId)
  return { error: null, copied }
}

/** Close the tester's sign-in; the test data stays for next time */
export async function disableTester() {
  const t = await testerAccount()
  if (!t) return
  // Ends the tester's open sessions too, and those of the test students she switched into
  await db.$transaction([
    db.user.update({ where: { id: t.userId }, data: { hashedPassword: null, sessionVersion: { increment: 1 } } }),
    db.user.updateMany({ where: { studentProfile: { teacherId: t.teacherId } }, data: { sessionVersion: { increment: 1 } } }),
  ])
}

async function ensureTestStudents(teacherId: string) {
  for (const s of TEST_STUDENTS) {
    const email = `${s.key}@${STUDENT_DOMAIN}`
    const found = await db.user.findUnique({ where: { email }, select: { id: true } })
    if (found) continue
    // No password: the tester opens these cabinets with «Войти как ученик» from the teacher's side
    await db.user.create({
      data: {
        email,
        name: `${s.firstName} ${s.lastName}`,
        role: "STUDENT",
        studentProfile: {
          create: {
            teacherId,
            firstName: s.firstName,
            lastName: s.lastName,
            currentLevel: s.level,
            age: s.age,
            isMinor: s.isKid,
            isKid: s.isKid,
            kidAge: s.kidAge,
            guardianName: s.isKid ? "Тестовый родитель" : null,
          },
        },
      },
    })
  }
}

/** Copies of the first lessons of each level, with their exercises and cards, owned by the tester */
async function ensureLessonCopies(testerUserId: string, sourceAuthorId: string) {
  // Copied before (also after a cut-off run): the same title and level is not copied twice
  const have = new Set((await db.lesson.findMany({ where: { authorId: testerUserId }, select: { titleRu: true, level: true } })).map((l) => `${l.level}|${l.titleRu}`))
  let copied = 0
  for (const level of LEVELS) {
    const lessons = await db.lesson.findMany({
      where: { authorId: sourceAuthorId, level, deletedAt: null, status: "PUBLISHED" },
      orderBy: { createdAt: "asc" },
      take: LESSONS_PER_LEVEL,
      include: { exercises: { where: { isActive: true } }, flashcards: { where: { isActive: true } } },
    })
    for (const l of lessons) {
      if (have.has(`${l.level}|${l.titleRu}`)) continue
      const { id: _id, createdAt: _c, updatedAt: _u, authorId: _a, currentVersionId: _v, exercises, flashcards, ...rest } = l
      // Lesson first, then its exercises and cards: smaller statements than one nested create
      const copy = await db.lesson.create({
        data: {
          ...rest,
          aiContext: rest.aiContext ?? undefined,
          content: rest.content ?? undefined,
          metadata: rest.metadata ?? undefined,
          authorId: testerUserId,
        },
        select: { id: true },
      })
      if (exercises.length) {
        await db.exercise.createMany({
          data: exercises.map(({ id: _eid, lessonId: _l, createdAt: _ec, updatedAt: _eu, ...e }) => ({
            ...e,
            lessonId: copy.id,
            content: e.content ?? undefined,
            correctAnswer: e.correctAnswer ?? undefined,
            hints: e.hints ?? undefined,
          })) as never,
        })
      }
      if (flashcards.length) {
        await db.flashcard.createMany({
          data: flashcards.map(({ id: _fid, lessonId: _l, createdAt: _fc, updatedAt: _fu, ...f }) => ({
            ...f,
            lessonId: copy.id,
            additionalForms: f.additionalForms ?? undefined,
          })) as never,
        })
      }
      copied++
    }
  }
  return copied
}

/** The adult test student gets the first lessons, so its cabinet is not empty */
async function assignStarterLessons(teacherId: string, testerUserId: string) {
  const adult = await db.studentProfile.findFirst({ where: { teacherId, user: { email: `adult@${STUDENT_DOMAIN}` } }, select: { id: true } })
  if (!adult) return
  const already = await db.lessonAssignment.count({ where: { studentId: adult.id } })
  if (already) return
  const lessons = await db.lesson.findMany({
    where: { authorId: testerUserId, deletedAt: null, level: { in: ["ZERO", "ALEF"] } },
    orderBy: { createdAt: "asc" },
    take: 4,
    select: { id: true },
  })
  await db.lessonAssignment.createMany({
    data: lessons.map((l, i) => ({ studentId: adult.id, lessonId: l.id, position: i })),
  })
}

export interface SandboxCabinet {
  userId: string
  label: string
  hint: string
  role: "TEACHER" | "STUDENT"
}

/**
 * The tester's sandbox as seen from a signed-in user: the test teacher and all its students.
 * Null for everyone outside it, and while the tester's sign-in is closed.
 */
export async function testerSandbox(userId: string | null | undefined): Promise<{ cabinets: SandboxCabinet[] } | null> {
  if (!userId) return null
  const t = await testerAccount()
  if (!t || !t.active) return null
  const students = await db.studentProfile.findMany({
    where: { teacherId: t.teacherId, archivedAt: null, user: { deletedAt: null } },
    orderBy: { createdAt: "asc" },
    select: { userId: true, firstName: true, lastName: true, isKid: true, kidAge: true, user: { select: { email: true } } },
  })
  const seeded = new Map<string, number>(TEST_STUDENTS.map((s, i) => [`${s.key}@${STUDENT_DOMAIN}`, i]))
  const hintFor = (s: (typeof students)[number]) =>
    !s.isKid ? (s.kidAge === "school" ? "школьник 12+" : "взрослый") : s.kidAge === "teen" ? "ребёнок 9–12" : s.kidAge === "older" ? "ребёнок 6–8, читает" : "ребёнок 6–8, не читает"
  // The four made-up students first, in their usual order; students the tester added later after them
  const ordered = [...students].sort((a, b) => (seeded.get(a.user.email) ?? 99) - (seeded.get(b.user.email) ?? 99))
  const cabinets: SandboxCabinet[] = [
    { userId: t.userId, label: "Учитель", hint: "кабинет преподавателя", role: "TEACHER" },
    ...ordered.map((s) => ({ userId: s.userId, label: s.firstName, hint: hintFor(s), role: "STUDENT" as const })),
  ]
  return cabinets.some((c) => c.userId === userId) ? { cabinets } : null
}
