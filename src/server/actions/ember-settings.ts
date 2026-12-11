"use server"

import { revalidatePath } from "next/cache"
import type { Prisma } from "@prisma/client"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { demoBlocked } from "@/server/services/demo"
import { EMBER_SETTINGS_KEY, emberSettingsSchema, resolveAllEmberSections } from "@/lib/ember-settings"

async function requireTeacher() {
  const session = await auth()
  return session?.user?.role === "TEACHER" ? session.user : null
}

/** Saves the teacher's Little Ember settings (looks and behaviour only; lessons and results are not touched) */
export async function saveEmberSettings(input: unknown) {
  const user = await requireTeacher()
  if (!user) return { success: false as const, error: "Нет доступа" }
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  const parsed = emberSettingsSchema.safeParse(input)
  if (!parsed.success) return { success: false as const, error: "Настройки не прошли проверку" }
  const value = JSON.parse(JSON.stringify({ sections: resolveAllEmberSections(parsed.data) })) as Prisma.InputJsonObject
  await db.siteSettings.upsert({
    where: { key: EMBER_SETTINGS_KEY },
    create: { key: EMBER_SETTINGS_KEY, value, updatedBy: user.id },
    update: { value, updatedBy: user.id },
  })
  revalidatePath("/teacher/settings/ember")
  return { success: true as const }
}

/** Back to the defaults: the stored row is cleared (not deleted), so every section uses the approved settings again */
export async function resetEmberSettings() {
  const user = await requireTeacher()
  if (!user) return { success: false as const, error: "Нет доступа" }
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  const value = { sections: {} }
  await db.siteSettings.upsert({
    where: { key: EMBER_SETTINGS_KEY },
    create: { key: EMBER_SETTINGS_KEY, value, updatedBy: user.id },
    update: { value, updatedBy: user.id },
  })
  revalidatePath("/teacher/settings/ember")
  return { success: true as const }
}
