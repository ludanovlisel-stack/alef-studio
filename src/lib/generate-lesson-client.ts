// Browser side of /api/ai/generate-full: text, then exercises, then flashcards — one request per step,
// each streaming status events. Shared by the "Новый урок" page and the AI panel.

import { CHATGPT_EFFORTS, isRetryableWriterError, type WriterEffort } from "@/lib/writer-effort"

export interface FullLessonResult { blocksCount: number; exercisesCount: number; flashcardsCount: number }

type SseData = {
  type: string; text?: string; step?: number
  blocksCount?: number; count?: number; flashcardsCount?: number; error?: string
}

export async function generateFullLessonSteps(
  body: { lessonId: string; topic: string; level: string; exCount: number; fcCount: number; materialContext?: string; writer?: "claude" | "chatgpt"; replace?: boolean },
  onStatus: (text: string, step: number) => void,
): Promise<FullLessonResult> {
  async function runStep(step: number, effort?: WriterEffort) {
    const response = await fetch("/api/ai/generate-full", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, step, effort }),
    })
    if (!response.ok || !response.body) {
      const text = await response.text().catch(() => "")
      let message = text
      try { message = (JSON.parse(text) as { error?: string }).error ?? text } catch { /* plain text */ }
      throw new Error(message || "Ошибка сервера")
    }
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ""
    let result: SseData = { type: "" }
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split("\n")
      buffer = lines.pop() ?? ""
      for (const line of lines) {
        if (!line.startsWith("data: ")) continue
        let data: SseData | null = null
        try { data = JSON.parse(line.slice(6).trim()) as SseData } catch { /* skip malformed event */ }
        if (!data) continue
        if (data.type === "status" && data.text) onStatus(data.text, step)
        if (data.type === "step_done" || data.type === "done") result = data
        if (data.type === "error") throw new Error(data.error ?? "Ошибка генерации")
      }
    }
    return result
  }

  // ChatGPT may not finish a long lesson within the server's 5 minutes: then it tries again, thinking less
  const efforts: Array<WriterEffort | undefined> = body.writer === "chatgpt" ? CHATGPT_EFFORTS : [undefined]
  let r1: SseData = { type: "" }
  for (let i = 0; i < efforts.length; i++) {
    try {
      r1 = await runStep(1, efforts[i])
      // The server was cut off mid-way: the stream ended without saying the step is done
      if (r1.type !== "step_done") throw new Error("terminated")
      break
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      if (i === efforts.length - 1 || !isRetryableWriterError(message)) {
        throw new Error(message === "terminated" ? "ChatGPT не успел написать урок. Попробуйте ещё раз или выберите Claude." : message)
      }
      onStatus("Урок получился длинным — ChatGPT пишет его ещё раз, быстрее...", 1)
    }
  }
  const r2 = await runStep(2)
  const r3 = await runStep(3)
  return { blocksCount: r1.blocksCount ?? 0, exercisesCount: r2.count ?? 0, flashcardsCount: r3.flashcardsCount ?? 0 }
}
