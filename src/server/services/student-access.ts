import { db } from "@/server/db"

// What a student may open, checked on the server for every request (never trusted from the page)

/** The lesson is assigned to the student, or is in a published course they are enrolled in */
export async function studentHasLesson(studentId: string, lessonId: string): Promise<boolean> {
  const [assigned, inCourse] = await Promise.all([
    db.lessonAssignment.count({ where: { studentId, lessonId, status: { not: "SKIPPED" } } }),
    db.enrollment.count({
      where: {
        studentId, isActive: true,
        course: { deletedAt: null, lessons: { some: { lessonId } } },
      },
    }),
  ])
  return assigned > 0 || inCourse > 0
}

/** A material the user may open: the teacher — any in the studio's library; a student — a public one or one given to them */
export async function canReadMaterial(user: { id: string; role?: string | null }, materialId: string): Promise<boolean> {
  if (user.role === "TEACHER") {
    return (await db.material.count({ where: { id: materialId, deletedAt: null } })) > 0
  }
  if (user.role !== "STUDENT") return false
  const student = await db.studentProfile.findUnique({ where: { userId: user.id }, select: { id: true } })
  if (!student) return false
  const n = await db.material.count({
    where: {
      id: materialId, deletedAt: null,
      OR: [{ isPublic: true }, { assignments: { some: { studentId: student.id } } }],
    },
  })
  return n > 0
}
