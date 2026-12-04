// ChatGPT (OpenAI) as a second writer of lesson texts. Called over plain HTTP, no SDK:
// one streamed Chat Completions request with a strict JSON schema, like the Claude calls in ai-json.ts.

/** OpenAI's flagship model; OPENAI_MODEL overrides it without a code change */
export const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-6.2-astra";

export function chatgptAvailable() {
  return !!process.env.OPENAI_API_KEY;
}

export type LessonWriter = "claude" | "chatgpt";

export function asLessonWriter(v: unknown): LessonWriter {
  return v === "chatgpt" ? "chatgpt" : "claude";
}

/** The raw JSON text of one answer, and why it stopped ("max_tokens" / "refusal" as in Claude's terms) */
export async function openaiJson(opts: {
  prompt: string;
  schema: Record<string, unknown>;
  maxTokens: number;
  effort?: "low" | "medium" | "high";
  onProgress?: () => void;
}): Promise<{ text: string; stopReason: string | null }> {
  const key = process.env.OPENAI_API_KEY;
  if (!key)
    throw new Error(
      "ChatGPT не подключён: в настройках сайта нет ключа OPENAI_API_KEY.",
    );

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      stream: true,
      // Reasoning counts against this limit too, so leave room above the answer itself
      max_completion_tokens: Math.round(opts.maxTokens * 1.5),
      ...(opts.effort ? { reasoning_effort: opts.effort } : {}),
      response_format: {
        type: "json_schema",
        json_schema: { name: "answer", strict: true, schema: opts.schema },
      },
      messages: [{ role: "user", content: opts.prompt }],
    }),
  });
  if (!res.ok || !res.body) {
    const body = await res.text().catch(() => "");
    console.error("[openai]", res.status, body.slice(0, 500));
    if (res.status === 401)
      throw new Error(
        "ChatGPT не принял ключ доступа (OPENAI_API_KEY). Проверьте ключ.",
      );
    if (res.status === 429)
      throw new Error(
        "ChatGPT: закончились деньги на балансе OpenAI или слишком много запросов. Проверьте баланс на platform.openai.com.",
      );
    throw new Error(
      `ChatGPT вернул ошибку ${res.status}. Попробуйте ещё раз или выберите Claude.`,
    );
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  let refusal = "";
  let finish: string | null = null;
  // Reasoning sends nothing for a while: keep the client's progress alive on a timer
  const ping = opts.onProgress ? setInterval(opts.onProgress, 3000) : null;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data: ") || line === "data: [DONE]") continue;
        let event: {
          choices?: Array<{
            delta?: { content?: string | null; refusal?: string | null };
            finish_reason?: string | null;
          }>;
        } | null = null;
        try {
          event = JSON.parse(line.slice(6));
        } catch {
          continue;
        }
        const choice = event?.choices?.[0];
        if (choice?.delta?.content) text += choice.delta.content;
        if (choice?.delta?.refusal) refusal += choice.delta.refusal;
        if (choice?.finish_reason) finish = choice.finish_reason;
      }
    }
  } finally {
    if (ping) clearInterval(ping);
  }
  const stopReason = refusal
    ? "refusal"
    : finish === "length"
      ? "max_tokens"
      : finish;
  return { text, stopReason };
}
export { asWriterEffort, type WriterEffort } from "@/lib/writer-effort";
