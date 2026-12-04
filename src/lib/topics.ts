// One colour per learning category, used everywhere a topic or lesson is shown
export type TopicCategory = "alphabet" | "conversation" | "grammar" | "vocabulary" | "listening" | "review"

export const TOPIC_META: Record<TopicCategory, { label: string; color: string }> = {
  alphabet: { label: "Алфавит и чтение", color: "var(--ds-powder)" },
  conversation: { label: "Разговор", color: "var(--ds-mint)" },
  grammar: { label: "Грамматика", color: "var(--ds-lavgray)" },
  vocabulary: { label: "Словарь", color: "var(--ds-beige)" },
  listening: { label: "Аудирование", color: "var(--ds-course)" },
  review: { label: "Повторение", color: "var(--ds-nested)" },
}

const RULES: Array<[TopicCategory, RegExp]> = [
  ["alphabet", /алфавит|букв|огласов|шва|никуд|софит|чтени|бегадкефат|дагеш/i],
  ["listening", /аудир|слуша|аудио/i],
  ["review", /повтор|итог|контрол|тест/i],
  ["conversation", /диалог|приветств|знакомств|разговор|фраз|прощани/i],
  ["grammar", /грамм|артикл|род\b|мужск|женск|множеств|местоим|прилагат|предложени|глагол|биньян|время|יש|אין|согласован/i],
  ["vocabulary", /числ|цвет|семь|дни|недел|слов|лексик|еда|дом/i],
]

export function topicCategory(title: string): TopicCategory {
  for (const [cat, re] of RULES) if (re.test(title)) return cat
  return "vocabulary"
}
