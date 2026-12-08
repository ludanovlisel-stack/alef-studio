import { beforeEach, describe, expect, it, vi } from "vitest"
import type { FakeDb } from "../helpers"

vi.mock("@/server/db", async () => ({ db: (await import("../helpers")).makeFakeDb() }))
vi.mock("@/auth", () => ({ auth: vi.fn() }))

import { db as realDb } from "@/server/db"
import { DEMO_AI_DAILY, TEACHER_AI_DAILY, spendAiFor } from "@/server/services/ai-quota"

const db = realDb as unknown as FakeDb

/** A counter kept in memory instead of the database */
function counter(start: number) {
  let requests = start
  db.marketingAiUsage.upsert.mockImplementation(async (args: { update: { requests: { increment: number } } }) => {
    requests += args.update.requests.increment
    return { id: "row", requests }
  })
  db.marketingAiUsage.update.mockImplementation(async (args: { data: { requests: { decrement: number } } }) => {
    requests -= args.data.requests.decrement
    return { id: "row", requests }
  })
  return () => requests
}

describe("дневной лимит платного ИИ", () => {
  beforeEach(() => {
    db.marketingAiUsage.upsert.mockReset()
    db.marketingAiUsage.update.mockReset()
    db.teacherProfile.findUnique.mockReset()
  })

  it("преподаватель: пока лимит не исчерпан — можно, потом — отказ и счётчик не растёт", async () => {
    db.teacherProfile.findUnique.mockResolvedValue({ isDemo: false })
    const used = counter(TEACHER_AI_DAILY - 1)
    expect(await spendAiFor("teacher")).toBeNull()
    expect(used()).toBe(TEACHER_AI_DAILY)
    expect(await spendAiFor("teacher")).toMatch(/лимит/)
    expect(used()).toBe(TEACHER_AI_DAILY)
  })

  it("у тестировщицы свой, меньший лимит", async () => {
    db.teacherProfile.findUnique.mockResolvedValue({ isDemo: true })
    const used = counter(DEMO_AI_DAILY)
    expect(await spendAiFor("tester")).toMatch(String(DEMO_AI_DAILY))
    expect(used()).toBe(DEMO_AI_DAILY)
  })

  it("курс списывает по единице за урок и не проходит, если уроков больше, чем осталось", async () => {
    db.teacherProfile.findUnique.mockResolvedValue({ isDemo: false })
    const used = counter(TEACHER_AI_DAILY - 10)
    expect(await spendAiFor("teacher", 30)).toMatch(/лимит/)
    expect(used()).toBe(TEACHER_AI_DAILY - 10)
    expect(await spendAiFor("teacher", 10)).toBeNull()
  })
})
