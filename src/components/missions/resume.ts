/** The stages of a mission, in order, and where a child stopped in one (kept in this browser only) */
export const STAGES = ["Комикс", "Тренировка", "Диалог", "Правило дня", "По ролям", "Испытание"] as const

export const resumeKey = (id: string) => `mission-resume:${id}`

export function readResume(id: string) {
  try { return localStorage.getItem(resumeKey(id)) } catch { return null }
}

export function writeResume(id: string, v: { stage: number; xp: number } | null) {
  try {
    if (v) localStorage.setItem(resumeKey(id), JSON.stringify(v))
    else localStorage.removeItem(resumeKey(id))
  } catch { /* private mode: the mission starts from the beginning */ }
}

/** The stage a child may resume from (1–5), or null */
export function parseResume(raw: string | null): { stage: number; xp: number } | null {
  let saved: { stage: number; xp: number } | null = null
  try { saved = raw ? JSON.parse(raw) : null } catch { saved = null }
  if (!saved || typeof saved.stage !== "number" || saved.stage < 1 || saved.stage > 5) return null
  return saved
}
