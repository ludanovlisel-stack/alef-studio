import { db } from "@/server/db"

/** Marks lessons as gone through in class on that day: assigns them if needed (a removed one comes back) */
export async function markCovered(studentId: string, lessonIds: string[], coveredAt: Date) {
  await db.$transaction(async (tx) => {
    const existing = await tx.lessonAssignment.findMany({
      where: { studentId, lessonId: { in: lessonIds } },
      orderBy: { assignedAt: "asc" },
    })
    const last = await tx.lessonAssignment.findFirst({
      where: { studentId, status: { not: "SKIPPED" } },
      orderBy: { position: "desc" },
      select: { position: true },
    })
    let position = last?.position ?? 0
    for (const lessonId of lessonIds) {
      const a = existing.find((e) => e.lessonId === lessonId)
      if (!a) {
        await tx.lessonAssignment.create({ data: { studentId, lessonId, position: ++position, coveredAt } })
      } else if (a.status === "SKIPPED") {
        // A lesson removed earlier comes back with what the student did in it
        await tx.lessonAssignment.update({
          where: { id: a.id },
          data: { coveredAt, position: ++position, status: a.completedAt ? "COMPLETED" : a.startedAt ? "IN_PROGRESS" : "PENDING" },
        })
      } else {
        await tx.lessonAssignment.update({ where: { id: a.id }, data: { coveredAt } })
      }
    }
  })

}
