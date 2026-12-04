"use server"

import { signIn } from "@/auth"
import { AuthError } from "next-auth"
import bcrypt from "bcryptjs"
import { z } from "zod"
import { db } from "@/server/db"

// DEMO_* are Sensitive in Vercel and can't be read outside the runtime,
// so the demo student is created/repaired here, where the real values exist.
async function ensureDemoStudent(email: string, password: string): Promise<string | null> {
  const existing = await db.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: {
      id: true, role: true, hashedPassword: true, deletedAt: true,
      teacherProfile: { select: { id: true } },
      studentProfile: { select: { id: true, firstName: true, isActive: true, archivedAt: true } },
    },
  })

  if (existing) {
    const isDemoLike =
      existing.role === "STUDENT" &&
      !existing.teacherProfile &&
      (!existing.studentProfile || existing.studentProfile.firstName === "Демо")
    if (!isDemoLike) return "Демо-почта занята другим аккаунтом"

    const passwordOk = !!existing.hashedPassword && (await bcrypt.compare(password, existing.hashedPassword))
    const profileOk = !!existing.studentProfile?.isActive && !existing.studentProfile.archivedAt
    if (passwordOk && profileOk && !existing.deletedAt) return null

    const teacherId = existing.studentProfile ? null : await findTeacherId()
    if (!existing.studentProfile && !teacherId) return "Демо-доступ не настроен"

    await db.user.update({
      where: { id: existing.id },
      data: {
        deletedAt: null,
        ...(passwordOk ? {} : { hashedPassword: await bcrypt.hash(password, 12) }),
        studentProfile: existing.studentProfile
          ? { update: { isActive: true, archivedAt: null } }
          : { create: { firstName: "Демо", lastName: "Ученик", currentLevel: "ZERO", teacherId: teacherId! } },
      },
    })
    return null
  }

  const teacherId = await findTeacherId()
  if (!teacherId) return "Демо-доступ не настроен"
  await db.user.create({
    data: {
      email: email.toLowerCase(),
      name: "Демо Ученик",
      role: "STUDENT",
      hashedPassword: await bcrypt.hash(password, 12),
      locale: "ru",
      studentProfile: { create: { firstName: "Демо", lastName: "Ученик", currentLevel: "ZERO", teacherId } },
    },
  })
  return null
}

const DEMO_COURSE_SLUG = "zero-level"

// Guests start from zero: enroll them in the A0 course and assign any of its lessons they don't have yet
async function ensureDemoCourse(email: string) {
  const [profile, course] = await Promise.all([
    db.studentProfile.findFirst({
      where: { user: { email: { equals: email, mode: "insensitive" } } },
      select: { id: true, lessonAssignments: { select: { lessonId: true } } },
    }),
    db.course.findFirst({
      where: { slug: DEMO_COURSE_SLUG, isPublished: true, deletedAt: null },
      select: {
        id: true,
        lessons: {
          where: { lesson: { status: "PUBLISHED", deletedAt: null } },
          orderBy: { position: "asc" },
          select: { lessonId: true, position: true },
        },
      },
    }),
  ])
  if (!profile || !course) return

  const assigned = new Set(profile.lessonAssignments.map((a) => a.lessonId))
  const missing = course.lessons.filter((l) => !assigned.has(l.lessonId))

  await db.enrollment.upsert({
    where: { studentId_courseId: { studentId: profile.id, courseId: course.id } },
    update: { isActive: true },
    create: { studentId: profile.id, courseId: course.id },
  })
  if (missing.length) {
    await db.lessonAssignment.createMany({
      data: missing.map((l) => ({ lessonId: l.lessonId, studentId: profile.id, position: l.position })),
    })
  }
}

async function findTeacherId(): Promise<string | null> {
  const teacher = await db.teacherProfile.findFirst({
    where: { user: { role: "TEACHER", deletedAt: null } },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  })
  return teacher?.id ?? null
}

export async function signInAsDemo(): Promise<{ error: string } | undefined> {
  // The public guest entrance is closed: testers get their own sign-in instead (Settings → «Доступ для тестировщика»)
  if (process.env.DEMO_GUEST_LOGIN !== "on") return { error: "Демо-вход отключён" }
  const email = process.env.DEMO_EMAIL?.trim()
  const password = process.env.DEMO_PASSWORD?.trim()

  if (!email || !password) {
    return { error: "Демо-доступ не настроен" }
  }
  if (!z.string().email().safeParse(email).success || password.length < 6) {
    console.error("[demo] DEMO_EMAIL must be a valid email and DEMO_PASSWORD at least 6 characters")
    return { error: "Демо-доступ настроен неверно" }
  }

  try {
    const problem = await ensureDemoStudent(email, password)
    if (problem) {
      console.error("[demo]", problem)
      return { error: problem }
    }
  } catch (err) {
    console.error("[demo] provisioning failed", err)
    return { error: "Демо-вход временно недоступен" }
  }

  try {
    await ensureDemoCourse(email)
  } catch (err) {
    console.error("[demo] course assignment failed", err)
  }

  // No server-side redirect: called from an onClick, the redirect would surface as a NEXT_REDIRECT error
  try {
    await signIn("credentials", { email, password, redirect: false })
  } catch (err) {
    if (err instanceof AuthError) {
      console.error("[demo] sign-in rejected", err.type)
      return { error: "Демо-вход временно недоступен" }
    }
    throw err
  }
  return undefined
}
