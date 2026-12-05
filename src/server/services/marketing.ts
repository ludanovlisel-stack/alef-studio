import { auth } from "@/auth"
import { db } from "@/server/db"
import { isDemoTeacherUser } from "@/server/services/demo"
import { normalizeMarketingSettings, SYSTEM_RULES, type MarketingSettings } from "@/lib/marketing"

// The marketing section's server side: who may use it, its settings, its log and the AI provider.

export const MARKETING_SETTINGS_KEY = "marketing.settings"

/** The real owner only: a teacher who is not the demo cabinet. Students and the demo get null. */
export async function marketingOwner(): Promise<{ userId: string } | null> {
  const session = await auth()
  if (session?.user?.role !== "TEACHER" || !session.user.id) return null
  if (await isDemoTeacherUser(session.user.id)) return null
  return { userId: session.user.id }
}

export async function getMarketingSettings(): Promise<MarketingSettings> {
  const row = await db.siteSettings.findUnique({ where: { key: MARKETING_SETTINGS_KEY } })
  return normalizeMarketingSettings(row?.value)
}

export async function saveMarketingSettings(next: MarketingSettings, userId: string) {
  const value = normalizeMarketingSettings(next)
  await db.siteSettings.upsert({
    where: { key: MARKETING_SETTINGS_KEY },
    create: { key: MARKETING_SETTINGS_KEY, value: value as object, updatedBy: userId },
    update: { value: value as object, updatedBy: userId },
  })
  return value
}

/** One line of the marketing log (who, what, on which record). Kept in the site's AuditLog with the MKT_ prefix. */
export async function logMarketing(userId: string | null, action: string, entity: string, entityId?: string | null, after?: Record<string, unknown>) {
  try {
    await db.auditLog.create({
      data: { userId, action: `MKT_${action}`, entity, entityId: entityId ?? null, after: (after ?? undefined) as object | undefined },
    })
  } catch (e) {
    console.error("[marketing] log failed", e)
  }
}

// ─── AI provider: Gemini on the free tier ────────────────────────────────────

/** Google's alias for its current Flash model; GEMINI_MODEL overrides it without a code change */
export const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || "gemini-flash-latest"

export const geminiConfigured = () => !!process.env.GEMINI_API_KEY?.trim()

/** Today in Israel, the day the usage counter is kept for */
export const usageDay = (d = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit" }).format(d)

export async function aiUsageToday() {
  const row = await db.marketingAiUsage.findUnique({ where: { provider_day: { provider: "gemini", day: usageDay() } } })
  return { requests: row?.requests ?? 0, failures: row?.failures ?? 0 }
}

export type AiFailure = "stopped" | "disabled" | "no_key" | "limit" | "error"
export type AiResult<T> = { ok: true; data: T } | { ok: false; reason: AiFailure; message: string }

const FAIL: Record<Exclude<AiFailure, "error">, string> = {
  stopped: "Автоматизации остановлены. Включите их в настройках маркетинга.",
  disabled: "ИИ выключен в настройках маркетинга. Можно работать по шаблонам.",
  no_key: "ИИ ещё не подключён: на сайте нет ключа GEMINI_API_KEY. Пока можно работать по шаблонам.",
  limit: "Дневной лимит запросов к ИИ исчерпан. Задача подождёт до завтра; пока можно работать по шаблонам.",
}

/**
 * One request to Gemini that must answer with JSON. Checks, in order: the stop button, the provider switch,
 * the key, our own daily limit. Every request is counted; nothing paid is ever called.
 * `shape` describes the JSON in words; `check` turns the parsed answer into T or throws.
 * Only public texts go here: never student data (on the free tier Google may use requests to improve its products).
 */
export async function marketingAiJson<T>(opts: {
  task: string
  prompt: string
  shape: string
  check: (raw: unknown) => T
  userId?: string | null
  maxOutputTokens?: number
}): Promise<AiResult<T>> {
  const s = await getMarketingSettings()
  if (s.stopped) return { ok: false, reason: "stopped", message: FAIL.stopped }
  if (s.aiProvider !== "gemini") return { ok: false, reason: "disabled", message: FAIL.disabled }
  const key = process.env.GEMINI_API_KEY?.trim()
  if (!key) return { ok: false, reason: "no_key", message: FAIL.no_key }

  const day = usageDay()
  const usage = await db.marketingAiUsage.upsert({
    where: { provider_day: { provider: "gemini", day } },
    create: { provider: "gemini", day, requests: 1, inputChars: opts.prompt.length },
    update: { requests: { increment: 1 }, inputChars: { increment: opts.prompt.length } },
  })
  if (usage.requests > s.aiDailyLimit) {
    await db.marketingAiUsage.update({ where: { id: usage.id }, data: { requests: { decrement: 1 }, inputChars: { decrement: opts.prompt.length } } })
    return { ok: false, reason: "limit", message: FAIL.limit }
  }

  const fail = async (message: string, reason: AiFailure = "error"): Promise<AiResult<T>> => {
    await db.marketingAiUsage.update({ where: { id: usage.id }, data: { failures: { increment: 1 } } }).catch(() => {})
    await logMarketing(opts.userId ?? null, "AI_FAILED", "ai", null, { task: opts.task, model: GEMINI_MODEL, error: message.slice(0, 300) })
    return { ok: false, reason, message }
  }

  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_RULES }] },
        contents: [{ role: "user", parts: [{ text: `${opts.prompt}\n\nОтветь только JSON такого вида:\n${opts.shape}` }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.8, maxOutputTokens: opts.maxOutputTokens ?? 4096 },
      }),
      signal: AbortSignal.timeout(50_000),
    })
    if (!res.ok) {
      const body = await res.text().catch(() => "")
      console.error("[gemini]", res.status, body.slice(0, 300))
      if (res.status === 429) return fail("Бесплатный лимит Gemini сейчас исчерпан. Попробуйте позже; пока можно работать по шаблонам.", "limit")
      if (res.status === 400 || res.status === 401 || res.status === 403) return fail("Gemini не принял запрос: проверьте ключ GEMINI_API_KEY (и модель GEMINI_MODEL, если она задана).")
      if (res.status === 404) return fail(`Модель ${GEMINI_MODEL} не найдена. Укажите другую в настройке GEMINI_MODEL.`)
      return fail(`Gemini временно недоступен (код ${res.status}). Попробуйте позже.`)
    }
    const json = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> }; finishReason?: string }> }
    const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? ""
    if (!text) return fail("Gemini не дал ответа (возможно, сработал его фильтр). Попробуйте переформулировать.")
    const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "")
    const data = opts.check(JSON.parse(cleaned))
    await db.marketingAiUsage.update({ where: { id: usage.id }, data: { outputChars: { increment: text.length } } }).catch(() => {})
    await logMarketing(opts.userId ?? null, "AI", "ai", null, { task: opts.task, model: GEMINI_MODEL, inChars: opts.prompt.length, outChars: text.length })
    return { ok: true, data }
  } catch (e) {
    console.error("[gemini]", e)
    return fail(e instanceof SyntaxError ? "Ответ ИИ не удалось разобрать. Попробуйте ещё раз." : "Не удалось получить ответ ИИ. Попробуйте ещё раз.")
  }
}
