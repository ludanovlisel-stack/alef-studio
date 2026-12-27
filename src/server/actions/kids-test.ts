"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { asKidsGroup, KIDS_GROUPS, KIDS_PARTS, stepsOf, type KidsTask } from "@/lib/kids-test"
import { currentTeacherId, demoBlocked } from "@/server/services/demo"
import { addKidsDrafts, saveKidsResult, taskData, writeKidsStep } from "@/server/services/kids-test"
import { spendAi } from "@/server/services/ai-quota"
import { createTts, MAX_TTS_CHARS, storedTts } from "@/server/services/tts"

const PAGE = "/teacher/diagnostics/kids"
const parts = KIDS_PARTS.map((p) => p.key) as [string, ...string[]]

const taskInput = z.object({
  part: z.enum(parts),
  kind: z.enum(["choice", "oral"]),
  picture: z.string().trim().max(16),
  textRu: z.string().trim().min(1, "Напишите задание").max(500),
  textHe: z.string().trim().max(500),
  say: z.string().trim().max(MAX_TTS_CHARS),
  passage: z.string().trim().max(3000),
  options: z.array(z.string().trim().max(200)).max(6).transform((o) => o.filter(Boolean)),
  correctAnswer: z.string().trim().min(1, "Укажите ответ").max(500),
}).superRefine((t, ctx) => {
  if (t.kind !== "choice") return
  const fail = (message: string) => ctx.addIssue({ code: "custom", message })
  if (t.options.length < 2) fail("Нужно хотя бы два варианта ответа")
  else if (!t.options.includes(t.correctAnswer)) fail("Правильный ответ должен быть одним из вариантов")
  else if (new Set(t.options).size !== t.options.length) fail("Варианты ответа не должны повторяться")
})

async function denied() {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") return "Нет доступа"
  return demoBlocked()
}

function place(group: string, step: number) {
  const g = asKidsGroup(group)
  return g && stepsOf(g).includes(step) ? { group: g, step } : null
}

const fail = (error: string) => ({ success: false as const, error })

/** Saves a corrected task, or adds a new one when id is null. A changed phrase needs a new recording */
export async function saveKidsTask(id: string | null, group: string, step: number, input: KidsTask) {
  const no = await denied()
  if (no) return fail(no)
  const at = place(group, step)
  if (!at) return fail("Неизвестная ступень")
  const parsed = taskInput.safeParse(input)
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Проверьте задание")
  const task = parsed.data as KidsTask
  if (!id) await addKidsDrafts(at.group, at.step, [task])
  else {
    const old = await db.kidsTestQuestion.findUnique({ where: { id }, select: { say: true, audioUrl: true } })
    if (!old) return fail("Задание не найдено")
    await db.kidsTestQuestion.update({ where: { id }, data: { ...taskData(task), audioUrl: (old.say ?? "") === task.say ? old.audioUrl : null } })
  }
  revalidatePath(PAGE)
  return { success: true as const }
}

/** Into the test, or back to the drafts */
export async function approveKidsTasks(ids: string[], approved: boolean) {
  const no = await denied()
  if (no) return fail(no)
  if (!Array.isArray(ids) || ids.length > 200) return fail("Слишком много заданий")
  await db.kidsTestQuestion.updateMany({ where: { id: { in: ids } }, data: { approvedAt: approved ? new Date() : null } })
  revalidatePath(PAGE)
  return { success: true as const }
}

/** Only a draft can be deleted; results keep their own wording of the tasks */
export async function deleteKidsTask(id: string) {
  const no = await denied()
  if (no) return fail(no)
  const { count } = await db.kidsTestQuestion.deleteMany({ where: { id, approvedAt: null } })
  if (!count) return fail("Сначала уберите задание из теста")
  revalidatePath(PAGE)
  return { success: true as const }
}

/** Paid: ChatGPT writes a set of drafts for the step */
export async function writeKidsStepWithChatGPT(group: string, step: number, wish: string) {
  const no = await denied()
  if (no) return fail(no)
  const at = place(group, step)
  if (!at) return fail("Неизвестная ступень")
  const over = await spendAi()
  if (over) return fail(over)
  try {
    const tasks = await writeKidsStep(at.group, at.step, String(wish ?? "").trim().slice(0, 1000))
    await addKidsDrafts(at.group, at.step, tasks)
    revalidatePath(PAGE)
    return { success: true as const, count: tasks.length }
  } catch (e) {
    return fail(e instanceof Error ? e.message : "ChatGPT не ответил")
  }
}

/** Paid once per phrase: the voice of a listening task the teacher has approved */
export async function voiceKidsTask(id: string) {
  const no = await denied()
  if (no) return fail(no)
  const q = await db.kidsTestQuestion.findUnique({ where: { id }, select: { say: true, approvedAt: true } })
  if (!q?.say) return fail("В задании нечего озвучивать")
  if (!q.approvedAt) return fail("Сначала утвердите задание")
  let url = await storedTts(q.say, "nova")
  if (!url) {
    const over = await spendAi()
    if (over) return fail(over)
    url = await createTts(q.say, "nova")
  }
  if (!url) return fail("Не получилось озвучить. Попробуйте позже")
  await db.kidsTestQuestion.update({ where: { id }, data: { audioUrl: url } })
  revalidatePath(PAGE)
  return { success: true as const, url }
}

const shownInput = z.object({
  group: z.enum(KIDS_GROUPS.map((g) => g.key) as [string, ...string[]]),
  finalStep: z.number().int().min(1).max(12),
  steps: z.array(z.object({
    step: z.number().int().min(1).max(12),
    passed: z.boolean(),
    answers: z.array(z.object({
      part: z.enum(parts), task: z.string().max(500), he: z.string().max(3500), answer: z.string().max(500),
      mark: z.union([z.literal(1), z.literal(0.5), z.literal(0)]),
    })).max(100),
  })).max(12),
})

/** The result goes to the card of the teacher's own student */
export async function saveKidsShow(studentId: string, input: z.input<typeof shownInput>) {
  const teacherId = await currentTeacherId()
  if (!teacherId) return { success: false, error: "Нет доступа" }
  const parsed = shownInput.safeParse(input)
  const group = parsed.success ? asKidsGroup(parsed.data.group) : null
  if (!parsed.success || !group || typeof studentId !== "string") return { success: false, error: "Не получилось прочитать результат теста" }
  const student = await db.studentProfile.findFirst({ where: { id: studentId, teacherId }, select: { id: true } })
  if (!student) return { success: false, error: "Ученик не найден" }
  await saveKidsResult(student.id, group, parsed.data.finalStep, parsed.data.steps as Parameters<typeof saveKidsResult>[3])
  revalidatePath(`/teacher/diagnostics/${student.id}`)
  return { success: true }
}
