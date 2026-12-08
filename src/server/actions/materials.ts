"use server"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { MaterialType, MaterialStatus, HebrewLevel } from "@prisma/client"
import { currentTeacherId, isDemoTeacherUser } from "@/server/services/demo"

/** The student belongs to the signed-in teacher */
async function ownStudent(studentId: string) {
  const teacherId = await currentTeacherId()
  if (!teacherId) return false
  return !!(await db.studentProfile.findFirst({ where: { id: studentId, teacherId }, select: { id: true } }))
}

/**
 * May the signed-in teacher change this material? The library is shared by the studio, so any teacher may;
 * the test (demo) teacher only the files she uploaded herself — the rest are seen by real students.
 */
async function editableMaterial(id: string) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") throw new Error("Forbidden")
  if (typeof id !== "string" || !id) throw new Error("Материал не найден")
  const material = await db.material.findFirst({ where: { id, deletedAt: null }, select: { id: true, uploadedBy: true } })
  if (!material) throw new Error("Материал не найден")
  if ((await isDemoTeacherUser(session.user.id)) && material.uploadedBy !== session.user.id) {
    throw new Error("В демо-кабинете это нельзя менять: эти материалы видят настоящие ученики.")
  }
  return session.user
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
  const data = updateSchema.parse(input)
  const { id, ...rest } = data
  const user = await editableMaterial(id)
  // A public material shows up for every real student: the test cabinet cannot publish one
  if (rest.isPublic && (await isDemoTeacherUser(user.id))) {
    throw new Error("В демо-кабинете нельзя открыть материал всем ученикам: его увидят настоящие ученики.")
  }

  await db.material.update({
    where: { id },
    data: rest,
  })

  revalidatePath("/teacher/materials")
  revalidatePath(`/teacher/materials/${id}`)
}

export async function deleteMaterial(id: string) {
  await editableMaterial(id)

  await db.material.update({
    where: { id },
    data: { deletedAt: new Date() },
  })

  revalidatePath("/teacher/materials")
}

export async function setMaterialFolder(id: string, folder: string | null) {
  await editableMaterial(id)
  if (folder !== null && (typeof folder !== "string" || folder.length > 200)) throw new Error("Неверная папка")

  await db.material.update({ where: { id }, data: { folder } })

  revalidatePath("/teacher/materials")
  revalidatePath(`/teacher/materials/${id}`)
}

export async function assignMaterial(materialId: string, studentId: string) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") throw new Error("Forbidden")
  if (!(await ownStudent(studentId))) throw new Error("Ученик не найден")
  if (!(await db.material.count({ where: { id: materialId, deletedAt: null } }))) throw new Error("Материал не найден")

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
  // The whole library (with the extracted text) is the teacher's; students see their materials on their own pages
  const session = await auth()
  if (session?.user?.role !== "TEACHER") throw new Error("Forbidden")

  const { search, level, type } = opts ?? {}
  const page = Math.max(1, Math.floor(Number(opts?.page) || 1))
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
