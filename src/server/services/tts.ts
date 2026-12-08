import { createHash } from "crypto"
import { head, put } from "@vercel/blob"

// The other speaker's lines in a spoken dialogue, voiced by OpenAI. Each phrase is voiced once and kept in the
// Blob store under a name made from its text and voice, so playing it again costs nothing.

/** A woman's and a man's voice: the first speaker of a dialogue gets the first, the second the other */
export const TTS_VOICES = ["nova", "onyx"] as const
export type TtsVoice = (typeof TTS_VOICES)[number]

/** The speaker's voice: speakers in order of first appearance take the voices in turn */
export function voiceFor(lines: { speaker: string }[], index: number): TtsVoice {
  const order = [...new Set(lines.map((l) => l.speaker.trim()))]
  return TTS_VOICES[Math.max(0, order.indexOf(lines[index].speaker.trim())) % TTS_VOICES.length]
}

const MODEL = () => process.env.OPENAI_TTS_MODEL?.trim() || "gpt-4o-mini-tts"
const INSTRUCTIONS =
  "Speak Modern Israeli Hebrew with a natural native accent, clearly and a little slower than usual, for a learner. " +
  "Follow the vowel points exactly."
export const MAX_TTS_CHARS = 400

function apiKey() {
  const k = process.env.OPENAI_API_KEY?.trim()
  return k && k.startsWith("sk-") ? k : null
}

export function ttsPath(text: string, voice: TtsVoice) {
  const hash = createHash("sha256").update(`${MODEL()}|${voice}|${text.normalize("NFC").trim()}`).digest("hex").slice(0, 40)
  return `tts/${voice}/${hash}.mp3`
}

/** The stored recording of this phrase, or null when it has not been voiced yet */
export async function storedTts(text: string, voice: TtsVoice): Promise<string | null> {
  try {
    return (await head(ttsPath(text, voice))).url
  } catch {
    return null
  }
}

/** Voices the phrase and stores it; null when the site has no OpenAI key or OpenAI refused */
export async function createTts(text: string, voice: TtsVoice): Promise<string | null> {
  const key = apiKey()
  if (!key) return null
  const res = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: MODEL(), voice, input: text.slice(0, MAX_TTS_CHARS), instructions: INSTRUCTIONS, response_format: "mp3" }),
  })
  if (!res.ok) {
    console.error("[tts]", res.status, (await res.text().catch(() => "")).slice(0, 300))
    return null
  }
  const audio = await res.arrayBuffer()
  const blob = await put(ttsPath(text, voice), audio, {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "audio/mpeg",
    cacheControlMaxAge: 31_536_000,
  })
  return blob.url
}
