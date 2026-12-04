"use server"

import { revalidatePath } from "next/cache"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { demoBlocked } from "@/server/services/demo"

const STATUSES = ["NEW", "CONTACTED", "ENROLLED", "DECLINED"] as const
export type InquiryStatusValue = (typeof STATUSES)[number]

async function isTeacher() {
  const session = await auth()
  return session?.user?.role === "TEACHER"
}

/** Mark a trial-lesson request: new, contacted, enrolled or declined */
export async function setInquiryStatus(id: string, status: InquiryStatusValue) {
  if (!(await isTeacher())) return { success: false as const, error: "Нет доступа" }
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  if (!STATUSES.includes(status)) return { success: false as const, error: "Неверный статус" }
  await db.inquiry.update({ where: { id }, data: { status } })
  revalidatePath("/teacher/inquiries")
  return { success: true as const }
}

/** The teacher's own note on a request (when she called, what was agreed) */
export async function setInquiryNote(id: string, note: string) {
  if (!(await isTeacher())) return { success: false as const, error: "Нет доступа" }
  { const blocked = await demoBlocked(); if (blocked) return { success: false as const, error: blocked } }
  await db.inquiry.update({ where: { id }, data: { note: note.trim().slice(0, 2000) || null } })
  revalidatePath("/teacher/inquiries")
  return { success: true as const }
}
