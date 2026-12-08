// The voice of the other speaker in a spoken dialogue: ?line=N of the exercise. Only lines the teacher wrote
// are voiced (never text sent by the visitor), each once; later plays get the stored recording.
import { auth } from "@/auth"
import { db } from "@/server/db"
import { spendDaily } from "@/server/services/ai-quota"
import { createTts, MAX_TTS_CHARS, storedTts, voiceFor } from "@/server/services/tts"
import type { DialogueContent } from "@/types/exercise"

export const maxDuration = 60

/** New phrases voiced a day per user; replaying stored ones is not counted */
const NEW_PER_DAY = 150

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return Response.json({ error: "Нужно войти" }, { status: 401 })

  const { id } = await params
  const index = Number(new URL(req.url).searchParams.get("line"))
  const exercise = await db.exercise.findUnique({ where: { id }, select: { type: true, content: true } })
  const lines = (exercise?.content as DialogueContent | null)?.lines
  const line = Number.isInteger(index) && lines ? lines[index] : undefined
  if (exercise?.type !== "DIALOGUE" || !line || line.isBlank) return Response.json({ error: "Не найдено" }, { status: 404 })

  const text = line.text.trim()
  if (!text || text.length > MAX_TTS_CHARS) return Response.json({ error: "Нет текста" }, { status: 404 })
  const voice = voiceFor(lines!, index)

  let url = await storedTts(text, voice)
  if (!url) {
    if (!(await spendDaily("tts", session.user.id, NEW_PER_DAY))) {
      return Response.json({ error: "На сегодня озвучка закончилась — продолжим завтра" }, { status: 429 })
    }
    url = await createTts(text, voice)
  }
  if (!url) return Response.json({ error: "Не получилось озвучить" }, { status: 503 })
  return Response.json({ url }, { headers: { "Cache-Control": "private, max-age=3600" } })
}
