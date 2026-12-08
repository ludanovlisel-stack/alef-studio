import { beforeEach, describe, expect, it, vi } from "vitest"
import type { FakeDb } from "../helpers"

vi.mock("@/server/db", async () => ({ db: (await import("../helpers")).makeFakeDb() }))
vi.mock("@/auth", () => ({ auth: vi.fn() }))
vi.mock("@vercel/blob", () => ({
  head: vi.fn(async () => { throw new Error("not found") }),
  put: vi.fn(async (path: string) => ({ url: `https://blob.test/${path}` })),
}))

import { auth } from "@/auth"
import { head, put } from "@vercel/blob"
import { db as realDb } from "@/server/db"
import { checkAnswer } from "@/lib/exercise-check"
import { GET } from "@/app/api/exercises/[id]/line-audio/route"
import { voiceFor } from "@/server/services/tts"

const db = realDb as unknown as FakeDb
const lines = [
  { speaker: "דָּנָה", text: "שָׁלוֹם, מָה שְׁלוֹמְךָ?", isBlank: false },
  { speaker: "אַתָּה", text: "בְּסֵדֶר, תּוֹדָה", isBlank: true, blankIndex: 0, hint: "Скажите, что всё хорошо" },
  { speaker: "דָּנָה", text: "נָעִים מְאוֹד", isBlank: false },
]
const content = { lines, spoken: true }
const answer = { answers: ["בְּסֵדֶר, תּוֹדָה"] }
const get = (line: string) => GET(new Request(`http://localhost/api/exercises/ex1/line-audio?line=${line}`), { params: Promise.resolve({ id: "ex1" }) })
const fetchMock = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal("fetch", fetchMock)
  process.env.OPENAI_API_KEY = "sk-test"
  vi.mocked(auth).mockResolvedValue({ user: { id: "student-1", role: "STUDENT" } } as never)
  db.exercise.findUnique.mockResolvedValue({ type: "DIALOGUE", content })
  db.marketingAiUsage.upsert.mockResolvedValue({ id: "u", requests: 1 })
  fetchMock.mockResolvedValue(new Response(new Uint8Array([1, 2, 3]), { status: 200 }))
})

describe("разговорный диалог: ответ голосом", () => {
  it("засчитывается, если распознано без огласовок и в полной записи", () => {
    expect(checkAnswer("DIALOGUE", content as never, answer as never, { answers: ["בסדר תודה"] })).toMatchObject({ isCorrect: true, score: 100 })
  })

  it("не засчитывается, если сказано другое", () => {
    const r = checkAnswer("DIALOGUE", content as never, answer as never, { answers: ["שלום"] })
    expect(r.isCorrect).toBe(false)
    expect(r.score).toBeLessThan(80)
  })

  it("обычный письменный диалог проверяется как раньше", () => {
    expect(checkAnswer("DIALOGUE", { lines } as never, answer as never, { answers: ["בסדר תודה"] }).isCorrect).toBe(true)
    expect(checkAnswer("DIALOGUE", { lines } as never, answer as never, { answers: ["בסדר"] }).isCorrect).toBe(false)
  })
})

describe("озвучка реплик собеседника", () => {
  it("без входа — нельзя", async () => {
    vi.mocked(auth).mockResolvedValue(null as never)
    expect((await get("0")).status).toBe(401)
  })

  it("реплика ученика и несуществующая строка не озвучиваются", async () => {
    expect((await get("1")).status).toBe(404)
    expect((await get("9")).status).toBe(404)
    expect((await get("x")).status).toBe(404)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("новая фраза озвучивается один раз и сохраняется, засчитываясь в дневной лимит", async () => {
    const res = await get("0")
    expect(res.status).toBe(200)
    expect((await res.json()).url).toMatch(/^https:\/\/blob\.test\/tts\/nova\/[0-9a-f]{40}\.mp3$/)
    const body = JSON.parse(String(fetchMock.mock.calls[0][1].body))
    expect(body).toMatchObject({ voice: "nova", input: lines[0].text })
    expect(put).toHaveBeenCalledWith(expect.stringMatching(/^tts\/nova\//), expect.anything(), expect.objectContaining({ addRandomSuffix: false }))
    expect(db.marketingAiUsage.upsert).toHaveBeenCalled()
  })

  it("уже озвученная фраза берётся из хранилища: без OpenAI и без лимита", async () => {
    vi.mocked(head).mockResolvedValueOnce({ url: "https://blob.test/stored.mp3" } as never)
    expect(await (await get("2")).json()).toEqual({ url: "https://blob.test/stored.mp3" })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(db.marketingAiUsage.upsert).not.toHaveBeenCalled()
  })

  it("только упражнения-диалоги", async () => {
    db.exercise.findUnique.mockResolvedValue({ type: "TRANSLATE", content: { lines } })
    expect((await get("0")).status).toBe(404)
  })

  it("у каждого собеседника свой голос", () => {
    expect(voiceFor(lines, 0)).toBe("nova")
    expect(voiceFor(lines, 1)).toBe("onyx")
    expect(voiceFor(lines, 2)).toBe("nova")
  })
})
