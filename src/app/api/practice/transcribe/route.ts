// Speech to text for the spoken practice tasks: a short recording in, the Hebrew it contains out.
// Uses OpenAI's transcription when the site has a working OPENAI_API_KEY; otherwise the browser
// recognises speech itself (GET tells it which). Recordings are not stored.
import { auth } from "@/auth"
import { spendDaily } from "@/server/services/ai-quota"

export const maxDuration = 60

const MAX_BYTES = 4_000_000 // about a minute of compressed speech; the page stops at 20 seconds
const PER_HOUR = 120
/** Recordings a day per user, counted in the database (every server instance sees the same count) */
const PER_DAY = 200
const HEBREW = /[א-ת]/
const HEBREW_HINT = "תמלול של תלמיד שאומר משפט קצר בעברית."

/** A real secret key, not a placeholder */
function apiKey() {
  const k = process.env.OPENAI_API_KEY?.trim()
  return k && k.startsWith("sk-") ? k : null
}

// Per server instance: after OpenAI refused the key once, stop sending recordings there
let keyRefused = false
const recent = new Map<string, number[]>()

function overLimit(userId: string) {
  const now = Date.now()
  const times = (recent.get(userId) ?? []).filter((t) => now - t < 3_600_000)
  times.push(now)
  recent.set(userId, times)
  return times.length > PER_HOUR
}

export async function GET() {
  const session = await auth()
  if (!session?.user) return Response.json({ error: "Нужно войти" }, { status: 401 })
  return Response.json({ server: !!apiKey() && !keyRefused })
}

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return Response.json({ error: "Нужно войти" }, { status: 401 })
  const key = apiKey()
  if (!key || keyRefused) return Response.json({ fallback: true }, { status: 503 })
  if (overLimit(session.user.id)) {
    return Response.json({ error: "Слишком много проверок подряд — сделайте перерыв и попробуйте позже" }, { status: 429 })
  }
  if (!(await spendDaily("transcribe", session.user.id, PER_DAY))) {
    return Response.json({ error: "На сегодня проверок произношения больше нет — продолжим завтра" }, { status: 429 })
  }

  const form = await req.formData().catch(() => null)
  const audio = form?.get("audio")
  if (!(audio instanceof File) || audio.size === 0) return Response.json({ error: "Запись пустая — попробуйте ещё раз" }, { status: 400 })
  if (audio.size > MAX_BYTES) return Response.json({ error: "Запись слишком длинная" }, { status: 413 })

  // Read once: each attempt sends its own copy of the bytes
  const bytes = await audio.arrayBuffer()
  const name = audio.name || "speech.webm"
  const type = audio.type || "application/octet-stream"

  // The newer model first. Its language setting is only a hint, and a short Hebrew phrase from a learner
  // can come back in Latin letters ("Ed" for אֶחָד); whisper-1 is held to the given language, so it gets
  // the recording again then, and also when the account has no access to the newer model.
  const models = [...new Set([process.env.OPENAI_TRANSCRIBE_MODEL || "gpt-4o-transcribe", "whisper-1"])]
  let notHebrew = ""
  for (const model of models) {
    const body = new FormData()
    body.append("file", new Blob([bytes], { type }), name)
    body.append("model", model)
    body.append("language", "he")
    // A neutral hint in Hebrew script: it never names the phrase, so it does not help a wrong answer pass
    body.append("prompt", HEBREW_HINT)
    const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body,
    })
    if (res.ok) {
      const data = (await res.json().catch(() => null)) as { text?: unknown } | null
      const text = String(data?.text ?? "").trim()
      if (!text || HEBREW.test(text)) return Response.json({ text })
      console.warn("[transcribe]", model, "answered without Hebrew letters", `${text.length} chars, ${bytes.byteLength} B`)
      notHebrew = text
      continue
    }
    const detail = await res.text().catch(() => "")
    console.error("[transcribe]", model, res.status, `${name} ${type} ${bytes.byteLength} B`, detail.slice(0, 300))
    if (res.status === 401) {
      keyRefused = true
      return Response.json({ fallback: true }, { status: 503 })
    }
    if (res.status === 429) {
      return Response.json({ error: "Проверка голоса сейчас перегружена — попробуйте через минуту" }, { status: 429 })
    }
  }
  // Both answered, but not in Hebrew: the page says what was heard and asks for another try
  if (notHebrew) return Response.json({ text: notHebrew, notHebrew: true })
  return Response.json({ error: "Не удалось распознать запись — попробуйте ещё раз" }, { status: 502 })
}
