"use server"

import { revalidatePath } from "next/cache"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { demoBlocked } from "@/server/services/demo"
import { isPracticeTaskSection } from "@/lib/practice"
import { getPracticeAutoSettings, PRACTICE_AUTO_KEY } from "@/server/services/practice"

async function requireTeacher() {
  const session = await auth()
  return session?.user?.role === "TEACHER" ? session.user : null
}

/** Turn the automatic tasks of one practice section on or off for all students */
export async function setPracticeAuto(section: string, enabled: boolean) {
  const user = await requireTeacher()
  if (!user) return { success: false, error: "Нет доступа" }
  if (!isPracticeTaskSection(section)) return { success: false, error: "Неизвестный раздел" }
  { const blocked = await demoBlocked(); if (blocked) return { success: false, error: blocked } }

  const value = { ...(await getPracticeAutoSettings()), [section]: enabled }
  await db.siteSettings.upsert({
    where: { key: PRACTICE_AUTO_KEY },
    create: { key: PRACTICE_AUTO_KEY, value, updatedBy: user.id },
    update: { value, updatedBy: user.id },
  })
  revalidatePath("/teacher/practice")
  return { success: true }
}

/** Show or hide one of the teacher's practice tasks without deleting it */
export async function setPracticeTaskActive(exerciseId: string, isActive: boolean) {
  const user = await requireTeacher()
  if (!user) return { success: false, error: "Нет доступа" }

  { const blocked = await demoBlocked(); if (blocked) return { success: false, error: blocked } }
  const ex = await db.exercise.findUnique({ where: { id: exerciseId }, select: { practiceSection: true } })
  if (!ex?.practiceSection) return { success: false, error: "Задание не найдено" }
  await db.exercise.update({ where: { id: exerciseId }, data: { isActive } })
  revalidatePath("/teacher/practice")
  return { success: true }
}
