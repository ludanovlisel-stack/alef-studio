import { openaiJson } from "@/lib/openai"
import { LEVEL_DESCRIPTIONS } from "@/lib/diagnostic-levels"
import { getLevelLabel, HEBREW_LEVELS } from "@/lib/utils"

// ChatGPT writes the level test questions; the teacher reviews them before anything is saved.

type Level = (typeof HEBREW_LEVELS)[number]

export interface DraftQuestion {
  textRu: string
  textHe: string
  options: string[]
  correctAnswer: string
  explanation: string
}

const QUESTION_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["textRu", "textHe", "options", "correctAnswer", "explanation"],
  properties: {
    textRu: { type: "string", description: "Задание по-русски: что нужно сделать" },
    textHe: { type: "string", description: "Текст на иврите, к которому задан вопрос (слово, фраза, предложение, короткий текст); пустая строка, если не нужен" },
    options: { type: "array", items: { type: "string" }, description: "Ровно 4 разных варианта ответа" },
    correctAnswer: { type: "string", description: "Правильный вариант, буква в букву как в options" },
    explanation: { type: "string", description: "Одно-два предложения по-русски: почему этот ответ правильный" },
  },
}

const LIST_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["questions"],
  properties: { questions: { type: "array", items: QUESTION_SCHEMA } },
}

function rules(level: Level) {
  const beginner = level === "ZERO" || level === "ALEF" || level === "ALEF_PLUS"
  return `Это вступительная диагностика уровня иврита для русскоязычных взрослых. Тест идёт по уровням снизу вверх;
человек переходит на следующий уровень, если ответил правильно хотя бы на половину вопросов.
Его проводит преподаватель вместе с человеком на пробном уроке в Google Meet.

Уровень: «${getLevelLabel(level, "ru")}» — ${LEVEL_DESCRIPTIONS[level]}.

Как писать вопросы:
- Вопросы проверяют, ВЛАДЕЕТ ли человек ивритом этого уровня, а не знает ли он факты об иврите.
  Никаких вопросов «сколько букв в алфавите», «в какую сторону читают», «что такое биньян» и т. п.
- Проверяй разное: чтение и понимание слов и фраз, перевод, выбор правильной формы (род, число, время, биньян, предлоги),
  понимание короткого предложения или текста, уместную реплику в бытовой ситуации.
- Иврит — в textHe или в вариантах ответа. ${beginner
    ? "На этом уровне ивритский текст пиши с огласовками (никуд)."
    : "На этом уровне ивритский текст пиши без огласовок, как в обычных текстах; огласовку ставь, только если без неё слово неоднозначно."}
- Ровно 4 варианта; неверные варианты правдоподобные (типичные ошибки учащихся), но однозначно неверные.
- Только один правильный ответ. Правильный вариант не должен выделяться длиной или формой.
- Сложность — точно этого уровня: не проще и не сложнее. Вопросы от более лёгкого к более трудному.
- Иврит — современный израильский, грамотный. Русский — живой и понятный.`
}

function clean(q: DraftQuestion): DraftQuestion | null {
  const options = [...new Set(q.options.map((o) => o.trim()).filter(Boolean))]
  const correct = q.correctAnswer.trim()
  if (!q.textRu.trim() || options.length < 2 || !options.includes(correct)) return null
  return { textRu: q.textRu.trim(), textHe: q.textHe.trim(), options, correctAnswer: correct, explanation: q.explanation.trim() }
}

async function ask(prompt: string, schema: Record<string, unknown>, maxTokens: number) {
  const { text, stopReason } = await openaiJson({ prompt, schema, maxTokens, effort: "medium" })
  if (stopReason === "refusal") throw new Error("ChatGPT отказался писать эти вопросы. Попробуйте переформулировать пожелание.")
  if (stopReason === "max_tokens") throw new Error("Ответ ChatGPT оборвался. Попробуйте ещё раз.")
  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new Error("ChatGPT ответил непонятно. Попробуйте ещё раз.")
  }
}

/** A new set of questions for a level */
export async function writeLevelQuestions(level: Level, count: number, wish: string) {
  const prompt = `${rules(level)}

Напиши ${count} вопросов для этого уровня.${wish ? `\n\nПожелание преподавателя: ${wish}` : ""}`
  const data = await ask(prompt, LIST_SCHEMA, 6000) as { questions: DraftQuestion[] }
  const questions = data.questions.map(clean).filter((q): q is DraftQuestion => !!q)
  if (!questions.length) throw new Error("ChatGPT не написал ни одного годного вопроса. Попробуйте ещё раз.")
  return questions
}

/** One question rewritten as the teacher asks, knowing the rest of the level so as not to repeat it */
export async function rewriteQuestion(level: Level, question: DraftQuestion, others: string[], wish: string) {
  const prompt = `${rules(level)}

Перепиши этот вопрос${wish ? ` по пожеланию преподавателя: ${wish}` : " так, чтобы он лучше проверял уровень"}.

Сейчас вопрос такой:
${JSON.stringify(question, null, 2)}

Остальные вопросы этого уровня (не повторяй их):
${others.map((t, i) => `${i + 1}. ${t}`).join("\n") || "—"}`
  const data = await ask(prompt, QUESTION_SCHEMA, 1500) as DraftQuestion
  const q = clean(data)
  if (!q) throw new Error("ChatGPT написал вопрос с ошибкой в вариантах. Попробуйте ещё раз.")
  return q
}
