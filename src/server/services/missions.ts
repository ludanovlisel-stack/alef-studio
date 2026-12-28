import { db } from "@/server/db"
import { generateJson } from "@/lib/ai-json"
import { MISSION_SCHEMA, missionPlayOf, missionPrompt, normalizeMission, type MissionData } from "@/lib/missions"

export function toMissionData(r: {
  id: string; title: string; place: string | null; emoji: string; topic: string | null; sortOrder: number; isActive: boolean; content: unknown
}): MissionData {
  return { id: r.id, title: r.title, place: r.place, emoji: r.emoji, topic: r.topic, sortOrder: r.sortOrder, isActive: r.isActive, content: normalizeMission(r.content), play: missionPlayOf(r.content) }
}

export async function listMissions(opts: { activeOnly?: boolean } = {}) {
  const rows = await db.kidsMission.findMany({
    where: opts.activeOnly ? { isActive: true } : {},
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  })
  return rows.map(toMissionData)
}

/** A whole mission from the model; nothing is saved. A thin answer is retried once. */
export async function generateMission(opts: { place: string; topic: string; rule: string }) {
  let last = null as ReturnType<typeof normalizeMission> | null
  let meta = { title: opts.place, emoji: "🧭" }
  for (let attempt = 0; attempt < 2; attempt++) {
    const raw = await generateJson<Record<string, unknown>>({
      model: "claude-sonnet-5-5",
      maxTokens: 16000,
      effort: "high",
      schema: MISSION_SCHEMA,
      label: "mission",
      prompt: missionPrompt(opts),
    })
    last = normalizeMission(raw)
    meta = { title: String(raw?.title ?? opts.place).trim() || opts.place, emoji: String(raw?.emoji ?? "🧭").trim() || "🧭" }
    const full = last.comic.length >= 4 && last.words.length >= 6 && last.dialog.length >= 3 && last.rule.tasks.length >= 3
    if (full) break
  }
  if (!last || !last.words.length) throw new Error("ИИ не собрал миссию. Попробуйте ещё раз.")
  return { ...meta, content: last }
}
