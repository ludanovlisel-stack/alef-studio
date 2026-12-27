"use server"

import { revalidatePath } from "next/cache"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { findTranslation, keepWord, removeWord, saveWord, type SaveResult, type WordInput } from "@/server/services/own-words"

const NO_STUDENT = { success: false as const, error: "Войдите в кабинет ученика" }

async function currentStudent() {
  const session = await auth()
  if (!session?.user?.id) return null
  return db.studentProfile.findUnique({ where: { userId: session.user.id }, select: { id: true, currentLevel: true } })
}

export async function saveOwnWord(input: WordInput): Promise<SaveResult> {
  const student = await currentStudent()
  if (!student) return NO_STUDENT
  const res = await saveWord(student, input)
  if (res.success) revalidatePath("/student/flashcards")
  return res
}

export async function keepLessonWord(flashcardId: string): Promise<{ success: boolean; error?: string }> {
  const student = await currentStudent()
  if (!student) return NO_STUDENT
  const res = await keepWord(student, flashcardId)
  if (res.success) revalidatePath("/student/flashcards")
  return res
}

export async function removeOwnWord(flashcardId: string): Promise<{ success: boolean; error?: string }> {
  const student = await currentStudent()
  if (!student) return NO_STUDENT
  const res = await removeWord(student, flashcardId)
  if (res.success) revalidatePath("/student/flashcards")
  return res
}

export async function suggestTranslation(he: string): Promise<string | null> {
  return (await currentStudent()) ? findTranslation(he) : null
}
