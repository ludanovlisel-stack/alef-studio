import { db } from "@/server/db"
import { openaiJson } from "@/lib/openai"
import { GRADE_TOPICS } from "@/lib/school-curriculum"
import { KIDS_PARTS, KIDS_PASS, kidsScore, stepLabel, type KidsGroup, type KidsPart, type KidsStepResult, type KidsTask, type KidsTaskRow } from "@/lib/kids-test"
import type { KidsTestQuestion } from "@prisma/client"

// ─── Tasks and results ────────────────────────────────────────────────────────

export function toKidsTask(q: KidsTestQuestion): KidsTaskRow {
  return {
    id: q.id, part: q.part as KidsPart, kind: q.kind === "choice" ? "choice" : "oral", picture: q.picture ?? "",
    textRu: q.textRu, textHe: q.textHe ?? "", say: q.say ?? "", passage: q.passage ?? "",
    options: Array.isArray(q.options) ? (q.options as string[]) : [], correctAnswer: q.correctAnswer, audioUrl: q.audioUrl,
  }
}

/** In the order of the test: words, speaking, reading, grammar */
export function byPart<T extends { part: string }>(rows: T[]): T[] {
  const order = KIDS_PARTS.map((p) => p.key as string)
  return rows.map((q, i) => ({ q, i })).sort((a, b) => order.indexOf(a.q.part) - order.indexOf(b.q.part) || a.i - b.i).map((x) => x.q)
}

export function taskData(t: KidsTask) {
  return {
    part: t.part, kind: t.kind, picture: t.picture || null, textRu: t.textRu, textHe: t.textHe || null, say: t.say || null,
    passage: t.passage || null, options: t.kind === "choice" ? t.options : [], correctAnswer: t.correctAnswer,
  }
}

/** The points are counted here again, not taken from the browser */
export async function saveKidsResult(studentId: string, group: KidsGroup, finalStep: number, steps: Array<Pick<KidsStepResult, "step" | "passed" | "answers">>) {
  const counted: KidsStepResult[] = steps.map((s) => {
    const { score, parts } = kidsScore(s.answers)
    return { ...s, score, parts, passed: s.passed && score >= KIDS_PASS }
  })
  await db.kidsTestResult.create({ data: { studentId, ageGroup: group, finalStep, steps: counted as object[] } })
}

// ─── ChatGPT writes the tasks; the teacher approves each before it is in the test ─────────────

const WHO: Record<KidsGroup, string> = {
  age6: "дети 6–8 лет: внимание короткое, многие ещё плохо читают и по-русски; всё через картинки, игру, животных, семью, еду, игрушки",
  age9: "дети 9–12 лет: читают по-русски свободно, любят загадки и истории; темы — школа, друзья, хобби, спорт, питомцы",
  age13: "подростки 13–17 лет: с ними нельзя как с малышами; темы — друзья, музыка, телефон, планы, поездки, мнение",
  school: "русскоязычные дети, которые учатся в обычной израильской школе; проверяем иврит, нужный на уроках этого класса",
}

const STEP_RULES = [
  "ступень 1 из 4, «начинает»: почти не знает иврита; самые частые слова (שלום, אמא, כלב), отдельные буквы",
  "ступень 2 из 4, «знает слова»: знает слова по темам, читает слоги и короткие слова с огласовками, называет предметы",
  "ступень 3 из 4, «говорит фразами»: простые предложения в настоящем времени, согласование рода и числа, читает короткие фразы",
  "ступень 4 из 4, «говорит свободно»: рассказывает о прошлом и планах, понимает короткую историю, прошедшее и будущее время",
]

export function kidsPrompt(group: KidsGroup, step: number, wish: string) {
  const school = group === "school"
  const [words, speaking, reading, grammar] = school ? [2, 2, 4, 4] : [4, 3, 3, 2]
  const nikud = !school || step <= 4
  return `Составь часть устного теста по ивриту для детей. Преподаватель показывает экран ребёнку на видеоуроке: ребёнок отвечает вслух, преподаватель отмечает.
Кто проходит: ${WHO[group]}.
${school ? `Класс: ${stepLabel(group, step)}. Программа класса: ${(GRADE_TOPICS[step] ?? []).map((t) => `${t.title} (${t.he})`).join("; ")}.` : `Уровень: ${STEP_RULES[step - 1]}.`}

Состав, по порядку:
1. WORDS, слова и слух — ${words}. Половина — на слух: ребёнок слышит say (слово или короткую фразу) и выбирает; в textRu напиши «Послушай и выбери», само услышанное в textRu и textHe не пиши. Остальные — назвать картинку или найти слово.
2. SPEAKING, разговор — ${speaking}, всегда kind=oral: вопрос к ребёнку на иврите в textHe, в textRu — что сделать. Отвечать нужно говоря, а не «да/нет».
3. READING, буквы и чтение — ${reading}: ${step === 1 && !school ? "узнать букву, найти такую же, прочитать слог" : "прочитать вслух слово или фразу, понять прочитанное; к короткому тексту в passage можно дать два вопроса с одинаковым passage"}.
4. GRAMMAR, грамматика — ${grammar}: только через живую фразу («один кот, а два — …?»), без терминов${school && step >= 7 ? ", кроме тех, что есть в программе класса" : ""}.

Правила:
- Все задания выполняются устно, писать ничего не нужно. Задания разные, не повторяй один приём подряд.
- kind=choice: ровно ${group === "age6" ? "3" : "4"} варианта, один верный; варианты — картинки-эмодзи или слова на иврите. kind=oral: options пустой, в correctAnswer — пример хорошего ответа на иврите.
- Для задания на слух вариантами делай эмодзи или слова, по которым однозначно ясно услышанное.
- picture — один подходящий эмодзи или пустая строка. Картинка не должна подсказывать ответ в задании, где нужно вспомнить или прочитать слово.
- textRu — коротко и тепло, на «ты», понятно ребёнку этого возраста.
- Иврит современный израильский, грамотный, ${nikud ? "весь с полными огласовками (никуд)" : "без огласовок, кроме неоднозначных слов"}.
- От лёгкого к трудному внутри части. Не бери задания из настоящих экзаменов и учебников.${wish ? `\n\nПожелание преподавателя: ${wish}` : ""}`
}

const str = (description: string) => ({ type: "string", description })
const SCHEMA = {
  type: "object", additionalProperties: false, required: ["tasks"],
  properties: {
    tasks: {
      type: "array",
      items: {
        type: "object", additionalProperties: false,
        required: ["part", "kind", "picture", "textRu", "textHe", "say", "passage", "options", "correctAnswer"],
        properties: {
          part: { type: "string", enum: KIDS_PARTS.map((p) => p.key) },
          kind: { type: "string", enum: ["choice", "oral"] },
          picture: str("Один эмодзи или пустая строка"),
          textRu: str("Задание ребёнку по-русски"),
          textHe: str("Иврит на экране или пустая строка"),
          say: str("Иврит, который ребёнок только слышит, или пустая строка"),
          passage: str("Короткий текст для чтения или пустая строка"),
          options: { type: "array", items: { type: "string" } },
          correctAnswer: str("choice — верный вариант буква в букву; oral — пример хорошего ответа"),
        },
      },
    },
  },
}

function clean(t: KidsTask): KidsTask | null {
  const s = (v: string) => String(v ?? "").trim()
  const task: KidsTask = {
    part: t.part, kind: t.part === "SPEAKING" ? "oral" : t.kind, picture: s(t.picture), textRu: s(t.textRu), textHe: s(t.textHe), say: s(t.say),
    passage: s(t.passage), options: [...new Set((t.options ?? []).map(s).filter(Boolean))], correctAnswer: s(t.correctAnswer),
  }
  if (!task.textRu || !task.correctAnswer) return null
  if (task.kind === "oral") return { ...task, options: [] }
  return task.options.length >= 2 && task.options.includes(task.correctAnswer) ? task : null
}

/** One paid request: a whole step of one group */
export async function writeKidsStep(group: KidsGroup, step: number, wish: string): Promise<KidsTask[]> {
  const { text, stopReason } = await openaiJson({ prompt: kidsPrompt(group, step, wish), schema: SCHEMA, maxTokens: 7000, effort: "medium" })
  if (stopReason === "refusal") throw new Error("ChatGPT отказался это делать. Попробуйте переформулировать пожелание.")
  if (stopReason === "max_tokens") throw new Error("Ответ ChatGPT оборвался. Попробуйте ещё раз.")
  const tasks = (JSON.parse(text) as { tasks: KidsTask[] }).tasks.map(clean).filter((t): t is KidsTask => !!t)
  if (!tasks.length) throw new Error("ChatGPT не написал ни одного годного задания. Попробуйте ещё раз.")
  return byPart(tasks)
}

/** New tasks go to the end of the step as drafts: the child does not get them until the teacher approves */
export async function addKidsDrafts(group: KidsGroup, step: number, tasks: KidsTask[]) {
  const last = await db.kidsTestQuestion.aggregate({ where: { ageGroup: group, step }, _max: { position: true } })
  const from = (last._max.position ?? 0) + 1
  await db.kidsTestQuestion.createMany({ data: tasks.map((t, i) => ({ ...taskData(t), ageGroup: group, step, position: from + i })) })
}
