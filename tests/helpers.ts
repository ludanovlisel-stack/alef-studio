import { vi } from "vitest"

// A stand-in for the Prisma client: every db.<model>.<method> is a vi.fn that returns nothing
// until a test gives it an implementation. The tests never touch the real database.

type Fn = ReturnType<typeof vi.fn>
export type FakeDb = Record<string, Record<string, Fn>> & { $transaction: Fn }

export function makeFakeDb(): FakeDb {
  const models = new Map<string, Record<string, Fn>>()
  const model = (name: string) => {
    if (!models.has(name)) {
      const methods = new Map<string, Fn>()
      models.set(name, new Proxy({} as Record<string, Fn>, {
        get(_t, m: string) {
          if (!methods.has(m)) methods.set(m, vi.fn(async () => (m === "count" ? 0 : m.endsWith("Many") && m !== "findMany" ? { count: 0 } : m === "findMany" ? [] : null)))
          return methods.get(m)
        },
      }))
    }
    return models.get(name)!
  }
  const $executeRaw = vi.fn(async () => 0)
  const $transaction = vi.fn(async (arg: unknown) => (Array.isArray(arg) ? Promise.all(arg) : (arg as (tx: unknown) => unknown)(proxy)))
  const proxy = new Proxy({} as FakeDb, {
    get(_t, key: string) {
      if (key === "$transaction") return $transaction
      if (key === "$executeRaw") return $executeRaw
      if (key === "then") return undefined
      return model(key)
    },
  })
  return proxy
}

export const TEACHER_A = { id: "user-teacher-a", role: "TEACHER" }
export const TEACHER_B = { id: "user-teacher-b", role: "TEACHER" }
export const STUDENT_A = { id: "user-student-a", role: "STUDENT" }
export const STUDENT_B = { id: "user-student-b", role: "STUDENT" }

export const PROFILE = {
  teacherA: "tp-a", teacherB: "tp-b",
  studentA: "sp-a", studentB: "sp-b",
}

/** teacher profile id by sign-in id; student profile id by sign-in id */
export function profileOf(userId: string) {
  return ({
    [TEACHER_A.id]: { id: PROFILE.teacherA, isDemo: false },
    [TEACHER_B.id]: { id: PROFILE.teacherB, isDemo: false },
    [STUDENT_A.id]: { id: PROFILE.studentA },
    [STUDENT_B.id]: { id: PROFILE.studentB },
  } as Record<string, { id: string; isDemo?: boolean }>)[userId] ?? null
}
