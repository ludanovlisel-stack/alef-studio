// Reading passages for the "Чтение" practice section: a short text split into sentences
// (Hebrew, reading in Russian letters, translation) plus comprehension questions.
import { levelPlan } from "@/lib/lesson-method"
import type { ExerciseData } from "@/types/exercise"

export interface ReadingSentence { he: string; translit: string; ru: string }
export interface ReadingQuestion { question: string; options: string[]; answer: string }

export interface ReadingTextData {
  id: string
  level: string
  title: string
  topic: string | null
  sentences: ReadingSentence[]
  questions: ReadingQuestion[]
  isActive: boolean
}

const str = { type: "string" } as const

export const READING_TEXT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "sentences", "questions"],
  properties: {
    title: str,
    sentences: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["he", "translit", "ru"],
        properties: { he: str, translit: str, ru: str },
      },
    },
    questions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["question", "options", "answer"],
        properties: { question: str, options: { type: "array", items: str }, answer: str },
      },
    },
  },
}

/** Length, grammar and vowel marks of a passage for each level */
// Upper levels read real passages: about 60–80 words at Bet, up to 250–320 at He
const TEXT_PLAN: Record<string, { sentences: string; words: string; total?: string; grammar: string; questions: number }> = {
  ZERO: { sentences: "3–4", words: "2–4", grammar: "только существительные, «это», «и», артикль ה; без глаголов или с одним глаголом настоящего времени", questions: 3 },
  ALEF: { sentences: "4–6", words: "3–5", grammar: "настоящее время, местоимения, «у меня есть», простые прилагательные", questions: 3 },
  ALEF_PLUS: { sentences: "5–7", words: "4–7", grammar: "настоящее время, предлоги ב/ל/מ, числа, вопросы", questions: 4 },
  BET: { sentences: "8–10", words: "6–9", total: "60–80", grammar: "прошедшее время биньяна пааль, связки «потому что», «но»", questions: 4 },
  GIMEL: { sentences: "11–14", words: "8–11", total: "100–130", grammar: "прошедшее и будущее время, разные биньяны", questions: 5 },
  DALET: { sentences: "15–19", words: "10–14", total: "180–230", grammar: "сложные предложения, смихут, пассивные формы", questions: 6 },
  HE: { sentences: "18–23", words: "11–16", total: "250–320", grammar: "газетный стиль, абстрактная лексика", questions: 6 },
}

export function readingTextPrompt(opts: { level: string; levelDesc: string; topic: string }) {
  const t = TEXT_PLAN[opts.level] ?? TEXT_PLAN.ALEF
  const p = levelPlan(opts.level)
  return `Ты методист по ивриту для русскоязычных учеников. Напиши текст для чтения уровня ${opts.levelDesc} на тему «${opts.topic}».

Текст:
- связный ${t.total ? "рассказ, статья или описание" : "маленький рассказ или описание"} (не список слов), ${t.sentences} предложений по ${t.words} слов${t.total ? `, всего ${t.total} слов на иврите — не короче` : ""};
- грамматика: ${t.grammar}; лексика — самая частотная для этого уровня;
- иврит: ${p.nikud};
- каждое предложение — отдельный элемент sentences: he — предложение на иврите, ${NO_TRANSLIT_LEVELS.includes(opts.level)
    ? "translit — пустая строка (на этом уровне читают без подсказки)"
    : "translit — чтение русскими буквами с ударением (знак ́ над ударной гласной, например «шало́м»)"}, ru — естественный перевод на русский.

title — короткое название текста на русском (2–4 слова).

Вопросы (questions): ровно ${t.questions} ${t.questions >= 5 ? "вопросов" : "вопроса"} на понимание текста, на русском языке.
- options — ровно ${p.options} коротких варианта на русском, answer — дословно один из них;
- ответ должен находиться в тексте, но вопрос не повторяет предложение дословно;
- неверные варианты правдоподобны и связаны с темой текста.

Чтение (translit) — только русскими буквами, без латиницы и знаков вроде ѓ: ה = «х» (הַבַּיִת — хаба́йит), ח и כ/ך = «х», צ = «ц», ע и א в начале слога не передаются или через «’».

ПЕРЕД ОТВЕТОМ ПРОВЕРЬ КАЖДОЕ ПРЕДЛОЖЕНИЕ:
- род и число согласованы (הִיא אוֹכֶלֶת, הֵם גָּרִים);
- числительные согласованы с родом существительного: שִׁשָּׁה תַּפּוּחִים (תַּפּוּחַ — м.р.), שֵׁשׁ עַגְבָנִיּוֹת (ж.р.);
- союз ו перед шва и перед ב/מ/פ пишется и читается как וּ: וּגְבִינָה (угвина́), וּמְחַיֶּכֶת;
- огласовки совпадают с чтением в translit; בּ = «б», ב = «в», כּ = «к», כ/ך = «х», פּ = «п», פ/ף = «ф»; после приставки ב/ל/כ/ו с гласной буква בגדכפת в начале слова сохраняет дагеш, если он есть в огласовках (בַּבֹּקֶר — бабо́кер);
- ударение стоит на правильном слоге (יוֹשֶׁבֶת — йоше́вет, כֶּלֶב — ке́лев, הוֹלֵךְ — холе́х);
- перевод точный, без английских слов;
- не используй слово «ивритский»: «еврейский алфавит», остальное — «на иврите».`
}

// The model sometimes slips Latin letters into the Russian reading (h for ה, "lisхон"): map them to Cyrillic
const LATIN_DIGRAPHS: Array<[RegExp, string]> = [[/kh|ch/g, "х"], [/sh/g, "ш"], [/ts|tz/g, "ц"]]
const LATIN: Record<string, string> = {
  a: "а", b: "б", c: "ц", d: "д", e: "е", f: "ф", g: "г", h: "х", i: "и", j: "й", k: "к", l: "л", m: "м",
  n: "н", o: "о", p: "п", q: "к", r: "р", s: "с", t: "т", u: "у", v: "в", w: "в", x: "кс", y: "й", z: "з",
  "á": "а́", "é": "е́", "í": "и́", "ó": "о́", "ú": "у́", "à": "а", "è": "е", "ò": "о", "ѓ": "х",
}
export function cyrillicTranslit(t: string) {
  let out = t.trim()
  for (const [re, to] of LATIN_DIGRAPHS) out = out.replace(re, to)
  return out.replace(/[a-zA-Záéíóúàèòѓ]/g, (ch) => {
    const low = LATIN[ch.toLowerCase()] ?? ch
    return ch === ch.toLowerCase() ? low : low.charAt(0).toUpperCase() + low.slice(1)
  }).replace(/(?<=[а-яё́])[А-ЯЁ]/g, (c) => c.toLowerCase())
}

/** Advanced students read without the Russian-letter reading */
export const NO_TRANSLIT_LEVELS = ["DALET", "HE"]

function cleanStrings(v: unknown): string[] {
  return Array.isArray(v) ? v.map((x) => String(x ?? "").trim()).filter(Boolean) : []
}

/** Sentences and questions from JSON stored in the DB or sent by a form, with broken items dropped */
export function normalizeReading(sentencesRaw: unknown, questionsRaw: unknown) {
  const sentences: ReadingSentence[] = (Array.isArray(sentencesRaw) ? sentencesRaw : [])
    .map((s) => s as Partial<ReadingSentence>)
    .map((s) => ({ he: String(s.he ?? "").trim(), translit: cyrillicTranslit(String(s.translit ?? "")), ru: String(s.ru ?? "").trim() }))
    .filter((s) => s.he)
  const questions: ReadingQuestion[] = (Array.isArray(questionsRaw) ? questionsRaw : [])
    .map((q) => q as Partial<ReadingQuestion>)
    .map((q) => ({ question: String(q.question ?? "").trim(), options: cleanStrings(q.options), answer: String(q.answer ?? "").trim() }))
    .filter((q) => q.question && q.options.length >= 2 && q.options.includes(q.answer))
  return { sentences, questions }
}

/** Comprehension questions as exercises for the shared exercise engine */
export function readingQuestionsAsExercises(textId: string, questions: ReadingQuestion[]): ExerciseData[] {
  return questions.map((q, i) => ({
    id: `gen:reading-${textId}-${i}`,
    type: "SINGLE_CHOICE",
    level: "ZERO",
    sortOrder: i,
    titleRu: `Вопрос ${i + 1} из ${questions.length}`,
    content: { question: q.question, options: q.options },
    correctAnswer: { answer: q.answer },
  }))
}

/** Starter topics, two per level, used to fill the section the first time */
export const STARTER_READING_TOPICS: Record<string, string[]> = {
  ZERO: ["Моя семья", "Мой дом"],
  ALEF: ["Утро Даны", "В кафе"],
  ALEF_PLUS: ["На рынке", "Мой друг"],
  BET: ["Выходные в Иерусалиме", "Новая работа"],
  GIMEL: ["Переезд в другой город", "Поездка на море"],
  DALET: ["Волонтёры в кибуце", "Технологии в нашей жизни"],
  HE: ["Городской транспорт", "Чтение в цифровую эпоху"],
}
