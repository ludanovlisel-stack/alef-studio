import { PrismaClient } from "@prisma/client"
import { PrismaPg } from "@prisma/adapter-pg"
import bcrypt from "bcryptjs"

// Creates (or resets) the demo STUDENT account used by "Войти как гость (демо)".
// Touches only the demo user and its studentProfile.

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const db = new PrismaClient({ adapter })

const DEMO_EMAIL = process.env.DEMO_EMAIL?.trim().toLowerCase()
const DEMO_PASSWORD = process.env.DEMO_PASSWORD?.trim()
const TEACHER_EMAIL = "ludanovliza@gmail.com"

async function main() {
  if (!DEMO_EMAIL || !DEMO_PASSWORD) {
    console.error("STOP: DEMO_EMAIL and DEMO_PASSWORD must be set")
    process.exitCode = 1
    return
  }
  if (DEMO_PASSWORD.length < 6) {
    console.error("STOP: DEMO_PASSWORD is shorter than 6 characters (login schema requires >= 6)")
    process.exitCode = 1
    return
  }

  const teacherUser = await db.user.findFirst({
    where: { email: { equals: TEACHER_EMAIL, mode: "insensitive" }, role: "TEACHER", deletedAt: null },
    include: { teacherProfile: true },
  })
  if (!teacherUser?.teacherProfile) {
    console.error("STOP: teacher account / teacherProfile not found")
    process.exitCode = 1
    return
  }
  const teacherId = teacherUser.teacherProfile.id

  const existing = await db.user.findFirst({
    where: { email: { equals: DEMO_EMAIL, mode: "insensitive" } },
    include: { teacherProfile: true, studentProfile: true },
  })

  const hashedPassword = await bcrypt.hash(DEMO_PASSWORD, 12)

  if (existing) {
    const isDemoLike =
      existing.role === "STUDENT" &&
      !existing.teacherProfile &&
      (!existing.studentProfile || existing.studentProfile.firstName === "Демо")
    if (!isDemoLike) {
      console.error(
        `STOP: a user with DEMO_EMAIL already exists and does not look like the demo student ` +
          `(role=${existing.role}, teacherProfile=${!!existing.teacherProfile}, ` +
          `studentProfile=${existing.studentProfile ? existing.studentProfile.firstName : "none"}). Not modified.`,
      )
      process.exitCode = 1
      return
    }

    await db.user.update({
      where: { id: existing.id },
      data: {
        hashedPassword,
        deletedAt: null,
        studentProfile: existing.studentProfile
          ? { update: { archivedAt: null, isActive: true } }
          : { create: { firstName: "Демо", lastName: "Ученик", currentLevel: "ZERO", teacherId } },
      },
    })
    console.log(`Updated demo student (profile ${existing.studentProfile ? "kept" : "created"})`)
  } else {
    await db.user.create({
      data: {
        email: DEMO_EMAIL,
        name: "Демо Ученик",
        role: "STUDENT",
        hashedPassword,
        locale: "ru",
        studentProfile: {
          create: { firstName: "Демо", lastName: "Ученик", currentLevel: "ZERO", teacherId },
        },
      },
    })
    console.log("Created demo student")
  }
}

main()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => db.$disconnect())
