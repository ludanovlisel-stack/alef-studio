// Shared by the server and the browser: how hard ChatGPT thinks, and when a faster retry makes sense.

/** How long ChatGPT thinks before writing: less thinking is faster, for lessons that would not fit in the server's 5 minutes */
export type WriterEffort = "low" | "medium" | "high";

export function asWriterEffort(v: unknown): WriterEffort {
  return v === "low" || v === "medium" ? v : "high";
}

/** The order of tries when a ChatGPT lesson runs out of time or length */
export const CHATGPT_EFFORTS: WriterEffort[] = ["high", "medium", "low"];

/** Errors worth one more, faster try: the server was cut off, or the answer was too long. Not a key or balance problem. */
export function isRetryableWriterError(message: string) {
  if (/ключ|баланс|OPENAI_API_KEY|Нет доступа|не найден/i.test(message)) return false;
  return /max_tokens|terminated|timeout|timed out|504|502|Failed to fetch|NetworkError|network|оборвал|An error occurred in the Server Components render|unexpected response/i.test(message);
}
