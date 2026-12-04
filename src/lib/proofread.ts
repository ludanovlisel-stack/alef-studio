// The Hebrew proofreading pass used by the lesson editor's "Проверить иврит" button and scripts

export interface ProofIssue { wrong: string; right: string; reason: string }

export const PROOF_SCHEMA = {
  type: "object", additionalProperties: false, required: ["issues"],
  properties: { issues: { type: "array", items: {
    type: "object", additionalProperties: false, required: ["wrong", "right", "reason"],
    properties: { wrong: { type: "string" }, right: { type: "string" }, reason: { type: "string" } },
  } } },
}

export function proofreadPrompt(title: string, material: string) {
  return `Ты строгий корректор учебных материалов по ивриту для русскоязычных учеников. Проверь урок «${title}» и найди ТОЛЬКО явные ошибки:
- орфография и огласовки на иврите (неверная или пропущенная огласовка там, где остальной текст огласован, дагеш, точка шин/син, неверная буква);
- род, число и согласование (глаголы, прилагательные, числительные, זֶה/זֹאת, местоимения);
- чтение русскими буквами, которое не совпадает с огласовками или ударением (בּ=б, ב=в, כּ=к, כ/ך=х, פּ=п, פ/ף=ф, ה=х), латиница в чтении;
- неверный перевод; «правильный» ответ в упражнении, который на самом деле неверен; варианты, где верных два;
- слово «ивритский» (правильно: «еврейский алфавит» или «на иврите»).
Не придирайся к стилю и не предлагай улучшений, только ошибки. wrong — точный фрагмент из материала, дословно, как он записан (достаточно длинный, чтобы встречаться однозначно); right — тот же фрагмент, исправленный; reason — коротко по-русски, в чём ошибка. Если ошибок нет — пустой список.

${material}`
}

/** Every text of a TipTap document, in order */
export function tiptapTexts(node: unknown, out: string[] = []): string[] {
  const n = node as { text?: string; content?: unknown[] }
  if (n?.text) out.push(n.text)
  for (const c of n?.content ?? []) tiptapTexts(c, out)
  return out
}

/** Replace a fragment inside any JSON value, keeping it valid JSON (quotes and backslashes stay escaped) */
export function replaceInJson<T>(value: T, wrong: string, right: string): { value: T; count: number } {
  const text = JSON.stringify(value ?? null)
  const w = JSON.stringify(wrong).slice(1, -1)
  const r = JSON.stringify(right).slice(1, -1)
  const parts = text.split(w)
  if (parts.length === 1) return { value, count: 0 }
  return { value: JSON.parse(parts.join(r)) as T, count: parts.length - 1 }
}
