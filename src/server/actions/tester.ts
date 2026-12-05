"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { auth } from "@/auth"
import { isDemoTeacherUser } from "@/server/services/demo"
import { disableTester, setupTester, testerAccount, testerSandbox } from "@/server/services/tester-access"
import { signTesterSwitchToken } from "@/lib/impersonation"

/** Only the real teacher manages the tester's access, never the tester themselves */
async function realTeacher() {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return null
  if (await isDemoTeacherUser(session.user.id)) return null
  return session.user
}

export async function getTesterAccess() {
  if (!(await realTeacher())) return null
  const t = await testerAccount()
  return t ? { email: t.email, active: t.active } : null
}

const schema = z.object({
  email: z.string().trim().email("Проверьте почту"),
  password: z.string().min(8, "Пароль — не короче 8 символов"),
})

export async function saveTesterAccess(email: string, password: string) {
  const user = await realTeacher()
  if (!user) return { success: false as const, error: "Нет доступа" }
  const parsed = schema.safeParse({ email, password })
  if (!parsed.success) return { success: false as const, error: parsed.error.issues[0]?.message ?? "Проверьте поля" }
  if (parsed.data.email.toLowerCase() === user.email?.toLowerCase()) {
    return { success: false as const, error: "Нужна другая почта — не ваша" }
  }
  try {
    const res = await setupTester(parsed.data.email, parsed.data.password, user.id)
    if (res.error) return { success: false as const, error: res.error }
    revalidatePath("/teacher/settings")
    return { success: true as const, copied: res.copied }
  } catch (e) {
    console.error("[tester] setup", e)
    return { success: false as const, error: "Не получилось создать доступ — попробуйте ещё раз" }
  }
}

export async function closeTesterAccess() {
  if (!(await realTeacher())) return { success: false as const, error: "Нет доступа" }
  await disableTester()
  revalidatePath("/teacher/settings")
  return { success: true as const }
}

/**
 * The tester moves between the test teacher and the test students without a password:
 * a short one-time token for the chosen cabinet, which the browser then signs in with.
 */
export async function switchTesterCabinet(targetUserId: string) {
  const session = await auth()
  const sandbox = await testerSandbox(session?.user?.id)
  if (!sandbox) return { success: false as const, error: "Нет доступа" }
  const target = sandbox.cabinets.find((c) => c.userId === targetUserId)
  if (!target) return { success: false as const, error: "Такого кабинета нет" }
  const token = await signTesterSwitchToken(target.userId)
  return { success: true as const, token, path: target.role === "TEACHER" ? "/teacher" : "/student" }
}
