"use server"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { MaterialType, MaterialStatus, HebrewLevel } from "@prisma/client"
import { currentTeacherId } from "@/server/services/demo"

/** The student belongs to the signed-in teacher */
async function ownStudent(studentId: string) {
  const teacherId = await currentTeacherId()
  if (!teacherId) return false
  return !!(await db.studentProfile.findFirst({ where: { id: studentId, teacherId }, select: { id: true } }))
}

const updateSchema = z.object({
  id: z.string(),
  title: z.string().min(1),
  folder: z.string().nullable().optional(),
  level: z.nativeEnum(HebrewLevel).nullable().optional(),
  levels: z.array(z.nativeEnum(HebrewLevel)).optional(),
  topics: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
  isPublic: z.boolean().optional(),
})

export async function updateMaterial(input: z.infer<typeof updateSchema>) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") throw new Error("Forbidden")

  const data = updateSchema.parse(input)
  const { id, ...rest } = data

  await db.material.update({
    where: { id },
    data: rest,
  })

  revalidatePath("/teacher/materials")
  revalidatePath(`/teacher/materials/${id}`)
}

export async function deleteMaterial(id: string) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") throw new Error("Forbidden")

  await db.material.update({
    where: { id },
    data: { deletedAt: new Date() },
  })

  revalidatePath("/teacher/materials")
}

export async function setMaterialFolder(id: string, folder: string | null) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") throw new Error("Forbidden")

  await db.material.update({ where: { id }, data: { folder } })

  revalidatePath("/teacher/materials")
  revalidatePath(`/teacher/materials/${id}`)
}

export async function assignMaterial(materialId: string, studentId: string) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") throw new Error("Forbidden")
  if (!(await ownStudent(studentId))) throw new Error("Ученик не найден")

  await db.materialAssignment.upsert({
    where: { materialId_studentId: { materialId, studentId } },
    create: { materialId, studentId, assignedBy: session.user.id },
    update: {},
  })

  revalidatePath(`/teacher/materials/${materialId}`)
}

export async function unassignMaterial(materialId: string, studentId: string) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") throw new Error("Forbidden")
  if (!(await ownStudent(studentId))) throw new Error("Ученик не найден")

  await db.materialAssignment.deleteMany({ where: { materialId, studentId } })
  revalidatePath(`/teacher/materials/${materialId}`)
}

export async function getMaterials(opts?: {
  search?: string
  level?: HebrewLevel
  type?: MaterialType
  page?: number
}) {
  const session = await auth()
  if (!session?.user) throw new Error("Unauthorized")

  const { search, level, type, page = 1 } = opts ?? {}
  const pageSize = 20
  const skip = (page - 1) * pageSize

  const where = {
    deletedAt: null,
    ...(level ? { level } : {}),
    ...(type ? { type } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: "insensitive" as const } },
            { tags: { has: search } },
            { topics: { has: search } },
          ],
        }
      : {}),
  }

  const [items, total] = await Promise.all([
    db.material.findMany({ where, skip, take: pageSize, orderBy: { createdAt: "desc" } }),
    db.material.count({ where }),
  ])

  return { items, total, pages: Math.ceil(total / pageSize) }
}
