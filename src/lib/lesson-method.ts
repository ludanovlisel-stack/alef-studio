// Lesson methodology given to the AI. A lesson is built around ONE connected dialogue or text: the vocabulary
// comes from it, the grammar is explained on its sentences, the speaking practice retells it. Each part carries
// a note for the teacher (how to run it, minute by minute, answers) that students never see (teacher-notes.ts).

interface LevelPlan {
  words: string
  /** How long the core dialogue or text is */
  text: string
  /** A dialogue for beginners, a story or article later */
  textKind: "dialogue" | "text"
  questions: string
  speaking: string
  options: 3 | 4
  nikud: string
  grammar: string
}

const LEVEL_PLANS: Record<string, LevelPlan> = {
  ZERO: { words: "6–8", text: "6–8 коротких реплик", textKind: "dialogue", questions: "3–4", speaking: "2", options: 3, nikud: "огласовки везде", grammar: "одно наблюдение без терминов, понятное новичку (например: артикль ה, как читаем справа налево, мужской и женский род)" },
  ALEF: { words: "8–10", text: "8–10 реплик", textKind: "dialogue", questions: "4", speaking: "2–3", options: 3, nikud: "огласовки везде", grammar: "одно базовое правило уровня Алеф (местоимения, настоящее время, יֵשׁ/אֵין, предлоги, род и число)" },
  ALEF_PLUS: { words: "8–12", text: "10–12 реплик", textKind: "dialogue", questions: "4–5", speaking: "3", options: 3, nikud: "огласовки везде", grammar: "одно правило уровня Алеф+ (прошедшее время пааль, смихут, числа, притяжательные формы)" },
  BET: { words: "10–12", text: "связный рассказ из 10–12 предложений", textKind: "text", questions: "5", speaking: "3", options: 4, nikud: "огласовки в новых словах и трудных местах", grammar: "одно правило уровня Бет (будущее время, биньяны пиэль/hифиль, придаточные)" },
  GIMEL: { words: "12–14", text: "связный текст из 12–15 предложений", textKind: "text", questions: "5–6", speaking: "3", options: 4, nikud: "огласовки только в новых и трудных словах", grammar: "одно правило уровня Гимель (биньяны, пассив, косвенная речь)" },
  DALET: { words: "12–15", text: "связный текст из 14–18 предложений (статья, письмо, история)", textKind: "text", questions: "6", speaking: "3", options: 4, nikud: "огласовки только в трудных словах", grammar: "одно правило уровня Далет (сложный синтаксис, газетный язык) с исключениями" },
  HE: { words: "12–15", text: "связный текст из 15–20 предложений (публицистика или литература)", textKind: "text", questions: "6", speaking: "3", options: 4, nikud: "без огласовок", grammar: "одно правило или стилистическое явление уровня Хей" },
}

export function levelPlan(level: string): LevelPlan {
  return LEVEL_PLANS[level] ?? LEVEL_PLANS.ALEF
}

// Minutes per part, scaled to the lesson length (60 min → 5/10/12/5/12/8/4/4)
export function blockMinutes(total: number) {
  const t = Math.max(20, total || 60)
  const r = (share: number) => Math.max(2, Math.round(t * share))
  const warmup = r(0.08), vocab = r(0.17), text = r(0.2), questions = r(0.08), grammar = r(0.2), speaking = r(0.13), culture = r(0.07)
  return { warmup, vocab, text, questions, grammar, speaking, culture, summary: Math.max(2, t - warmup - vocab - text - questions - grammar - speaking - culture) }
}

export function lessonContentPrompt(opts: {
  levelDesc: string
  level: string
  title: string
  topic: string
  durationMinutes: number
  context?: string
  /** Words of the student's earlier lessons, for the warm-up */
  earlierWords?: string[]
}) {
  if (isLetterLesson(opts.title, opts.topic)) return letterLessonPrompt(opts)
  const p = levelPlan(opts.level)
  const m = blockMinutes(opts.durationMinutes)
  const dialogue = p.textKind === "dialogue"
  const beginner = ["ZERO", "ALEF"].includes(opts.level)
  const earlier = opts.earlierWords?.length
    ? `слова прошлых уроков: ${opts.earlierWords.join(", ")}`
    : "самые базовые слова и фразы, которые ученик этого уровня уже знает (приветствия, местоимения, числа и т. п.)"
  return `Ты опытный методист по ивриту для взрослых русскоязычных учеников. Составь ПОЛНОЦЕННЫЙ урок уровня ${opts.levelDesc} на ${opts.durationMinutes} мин.
Тема: "${opts.topic}"
Название урока: "${opts.title}"${opts.context ?? ""}

ГЛАВНЫЙ ПРИНЦИП: урок строится вокруг ОДНОГО связного ${dialogue ? "диалога" : "текста"} (${p.text}) — живой ситуации по теме урока с понятным сюжетом и одними и теми же героями от начала до конца. Все слова словаря взяты из этого ${dialogue ? "диалога" : "текста"}, грамматика объясняется на его предложениях, разговорная практика опирается на него. Урок читается как одна история, а не как набор отдельных фраз.

Ученик открывает урок сам и должен понять всё без преподавателя: объясняй полно и понятно, простым русским языком, с примерами.

Заполни массив blocks строго в таком порядке. Каждая часть начинается с блока heading с указанным заголовком. В конце каждой части — блок teacher.

Блок teacher — заметка ТОЛЬКО для преподавателя, ученик её не видит. Пиши в ней: сколько минут занимает часть и как её провести по шагам (что спросить, что попросить сделать вслух, как усложнить для сильного ученика), а где есть вопросы — правильные ответы. Начинай текст со времени в скобках, например «(${m.vocab} мин) …». Всё, что нужно ученику, пиши в обычных блоках, а не в teacher.

1. heading «Тема и цель»
   - text: 2–3 предложения — о чём урок и что ученик сможет сказать и понять в конце (конкретно: «сможете заказать кофе и спросить цену»).
   - tip: «Что нужно знать заранее: …» — 1 строка.
   - teacher: общий план урока по минутам — все части с их временем (Разминка ${m.warmup} → Словарь ${m.vocab} → ${dialogue ? "Диалог" : "Текст"} ${m.text} → Вопросы ${m.questions} → Грамматика ${m.grammar} → Разговор ${m.speaking} → Культура ${m.culture} → Итог ${m.summary}).

2. heading «Разминка и повторение»
   - text: короткое задание (1 предложение), например «Ответьте вслух на вопросы».
   - 3–4 блока example: вопрос или фраза на иврите на ${earlier}; he — вопрос, transliteration — чтение, ru — перевод. Хотя бы один вопрос подводит к теме нового урока.
   - teacher: (${m.warmup} мин) как провести разминку и примерные ответы.

3. heading «Словарь»
   - table с headers ["Иврит","Произношение","Перевод","Пример"]: ровно ${p.words} слов и выражений из ${dialogue ? "диалога" : "текста"} урока. Произношение — русскими буквами с ударением (знак ́ над ударной гласной), например «хату́ль». Пример — короткая фраза на иврите с этим словом, затем « — » и перевод, например «הַחָתוּל יָשֵׁן — Кот спит». Пример НЕ повторяет фразу из ${dialogue ? "диалога" : "текста"}. Для глаголов в столбце «Иврит» — форма из урока, в «Перевод» — и инфинитив.
   - tip: как легче запомнить слова урока (общий корень, похожее русское слово, группа по смыслу, мужской и женский род) — 1–2 предложения.
   - teacher: (${m.vocab} мин) как отработать слова: произнести вслух, назвать по картинке или жесту, закрыть перевод и вспомнить.

4. heading «${dialogue ? "Диалог" : "Текст"}: <короткое название на русском>»
   - text: 1–2 предложения по-русски: кто ${dialogue ? "говорит" : "герои"}, где и что происходит.
   - ${dialogue ? `${p.text}: каждая реплика — отдельный блок example, he начинается с имени говорящего на иврите и двоеточия (например «דָּנָה: שָׁלוֹם!»), ru — тоже с именем по-русски («Дана: Привет!»)` : `${p.text}: каждое 1–2 предложения — отдельный блок example (he, transliteration, ru), абзацы идут по порядку`}. ВСЕ слова словаря встречаются здесь. Язык естественный — так говорят в Израиле сегодня, без книжных и устаревших оборотов (кроме уровня Хей, если тема литературная).
   - tip: на что обратить внимание при чтении (1–2 предложения).
   - teacher: (${m.text} мин) как работать с ${dialogue ? "диалогом" : "текстом"}: прочитать вслух${dialogue ? " по ролям" : ""}, разобрать трудные места, перечитать без перевода.

5. heading «Вопросы к ${dialogue ? "диалогу" : "тексту"}»
   - text: задание — «Ответьте на вопросы по ${dialogue ? "диалогу" : "тексту"}»${beginner ? " (можно одним словом на иврите)" : ""}.
   - ${p.questions} вопросов по содержанию: ${beginner ? "каждый вопрос — отдельный блок text по-русски, пронумерованный («1. Как зовут девушку?»)" : "каждый вопрос — отдельный блок example на иврите (he, transliteration, ru)"}. Один из вопросов — «правда или неправда» с утверждением по ${dialogue ? "диалогу" : "тексту"}.
   - teacher: (${m.questions} мин) правильные ответы на все вопросы на иврите с переводом.

6. heading «Грамматика: <название правила>»
   ${p.grammar}. Правило связано с ${dialogue ? "диалогом" : "текстом"} урока.
   - text: правило простыми словами, 3–5 предложений: что это, когда используется, как образуется. Опирайся на фразу из ${dialogue ? "диалога" : "текста"} («Помните, Дана сказала…»). Термины поясняй.
   - table: таблица форм (например лицо / форма на иврите / произношение / перевод; или ед. и мн. число, м. и ж. род) — 3–8 строк.
   - 4–6 блоков example: примеры правила со словами урока (he, transliteration, ru).
   - heading «Частые ошибки»
   - table с headers ["Неправильно","Правильно","Почему"]: 2–3 типичные ошибки русскоязычных учеников именно в этом правиле; «Почему» — коротко по-русски.
   - tip: как проверить себя (1–2 предложения).
   - teacher: (${m.grammar} мин) как объяснить и закрепить: найти правило в ${dialogue ? "диалоге" : "тексте"}, изменить форму, составить свой пример.

7. heading «Разговорная практика»
   - ${p.speaking} заданий: text с заданием («Разыграйте похожий диалог, но…», «Расскажите о себе…», «Спросите партнёра…») и сразу за ним example — образец ответа на иврите со словами урока.
   - teacher: (${m.speaking} мин) как провести: сначала по образцу, затем со своими словами, поменяться ролями; что исправлять.

8. heading «Культура и жизнь в Израиле»
   - text: 3–5 предложений о реальной жизни в Израиле, связанной с темой урока (как говорят и ведут себя в такой ситуации, что принято, чего избегать). Только достоверные, общеизвестные факты — ничего не выдумывай; если не уверен в факте, напиши о том, в чём уверен.
   - 1–2 блока example: живое выражение, которое так и говорят израильтяне в этой ситуации (he, transliteration, ru).
   - teacher: (${m.culture} мин) вопрос для обсуждения с учеником.

9. heading «Итог и домашнее задание»
   - text: «Теперь я умею: …» — 3–4 пункта, каждый с новой строки (критерии самопроверки).
   - tip: «Домашнее задание: …» — 2–3 задания на материал урока (перечитать ${dialogue ? "диалог по ролям" : "текст вслух"}, написать 3–5 своих предложений по правилу, рассказать о себе по теме и т. п.).
   - teacher: (${m.summary} мин) как подвести итог.

Правила:
- Иврит: ${p.nikud}.
- Объясняй полно, но без воды: каждое предложение по делу.
- Никаких новых слов на иврите вне словаря и ${dialogue ? "диалога" : "текста"}, кроме самых базовых (это, и, не, артикль ה, местоимения) и слов из разминки.
- Блоки example — только для иврита (he — иврит, transliteration — чтение русскими буквами с ударением, ru — перевод).
- Не сравнивай с английским языком — только иврит и русский.

${HEBREW_CHECKLIST}`
}

/** A lesson on the letters: the student cannot read words yet, so the lesson teaches shapes, sounds and syllables */
function letterLessonPrompt(opts: { levelDesc: string; title: string; topic: string; durationMinutes: number; context?: string; earlierWords?: string[] }) {
  const t = Math.max(20, opts.durationMinutes || 60)
  const min = (share: number) => Math.max(2, Math.round(t * share))
  return `Ты опытный методист по ивриту для взрослых русскоязычных учеников. Составь урок АЛФАВИТА на ${t} мин.
Тема: "${opts.topic}"
Название урока: "${opts.title}"${opts.context ?? ""}

Это урок по буквам: ученик учит еврейские буквы и ещё не умеет читать слова. Объясняй полно и понятно, ученик открывает урок сам.

Заполни массив blocks строго в таком порядке. Каждая часть начинается с блока heading с указанным заголовком, в конце каждой части — блок teacher: заметка ТОЛЬКО для преподавателя (ученик её не видит) — сколько минут и как провести часть по шагам; начинай со времени в скобках, например «(${min(0.2)} мин) …».

1. heading «Тема и цель» — text: какие буквы учим и что ученик сможет после урока (2–3 предложения); teacher: общий план урока по минутам.
2. heading «Разминка и повторение» — text: задание; 3–4 блока example: буквы или слоги прошлых уроков (he — буква или слог, transliteration — как читается, ru — название буквы). Если это первый урок — коротко о том, что иврит читают справа налево и в нём 22 буквы. teacher: (${min(0.08)} мин) как провести.
3. heading «Буквы урока» — table с headers ["Буква","Название","Звук","Как запомнить"]: каждая буква урока (из названия урока); если у буквы есть конечная форма или вариант с точкой — отдельной строкой. «Как запомнить» — образ или подсказка, на что похожа форма. Затем text: 2–4 предложения о том, как писать эти буквы (из каких линий состоят, где начинаем). teacher: (${min(0.25)} мин).
4. heading «Не перепутай» — table с headers ["Буква","Похожая буква","Как отличить"]: пары похожих букв, где хотя бы одна из этого урока. teacher: (${min(0.1)} мин).
5. heading «Огласовки и слоги» — text: какие огласовки используем (2–3 предложения, если огласовки ещё не проходили — объясни, что это знаки гласных под и над буквами); table с headers ["Слог","Чтение"]: 8–12 слогов из букв урока с огласовками. teacher: (${min(0.15)} мин).
6. heading «Читаем слова» — 5–8 блоков example: короткие настоящие слова только из букв этого урока и прошлых уроков; he — слово с огласовками, transliteration — чтение с ударением, ru — перевод (для интереса). teacher: (${min(0.12)} мин) как читать: по слогам, потом целиком.
7. heading «Культура и жизнь в Израиле» — text: 2–4 предложения — где в Израиле встречаются эти буквы (вывески, номера, имена) или интересный достоверный факт о буквах. Ничего не выдумывай. teacher: (${min(0.04)} мин).
8. heading «Итог и домашнее задание» — text: «Теперь я умею: …» — 3 пункта с новой строки; tip: «Домашнее задание: …» — прописать буквы, прочитать слоги вслух, найти буквы на упаковках и вывесках. teacher: (${min(0.06)} мин).

Правила:
- Огласовки везде.
- Не используй буквы, которых нет в этом уроке и в пройденных до него по алфавиту.
- Не сравнивай с английским языком — только иврит и русский.

${HEBREW_CHECKLIST}`
}

// Errors the model made in trial lessons; checked explicitly before answering
const HEBREW_CHECKLIST = `ПЕРЕД ОТВЕТОМ ПРОВЕРЬ КАЖДУЮ ФРАЗУ НА ИВРИТЕ:
- Род и число согласованы: существительное женского рода требует глагола и прилагательного в женском роде (הַצִּפּוֹר שָׁרָה, הַחֲתוּלָה יְשֵׁנָה, а не שָׁר / יָשֵׁן); множественное — во множественном.
- Произношение по буквам: בּ с точкой = «б», ב без точки = «в» (כֶּלֶב — ке́лев); כּ = «к», כ и ך = «х»; פּ = «п», פ и ף = «ф»; ו как гласная = «о» или «у».
- Огласовки стоят на всех буквах, где они нужны, и совпадают с произношением в столбце «Произношение».
- Числа в тексте совпадают с реальным количеством («три слова», если в словаре три слова).
- Не используй слово «ивритский» — его нет в русском языке: «еврейский алфавит», «еврейские буквы», а слова и фразы — «на иврите».`

export interface LessonMaterial {
  vocabulary: Array<{ he: string; translit: string; ru: string }>
  phrases: Array<{ he: string; translit: string; ru: string }>
}

// Pull the shared vocabulary and phrases out of generated blocks, for exercises and flashcards
export function materialFromBlocks(blocks: Array<Record<string, unknown>>): LessonMaterial {
  const vocabulary: LessonMaterial["vocabulary"] = []
  const phrases: LessonMaterial["phrases"] = []
  // A dialogue line starts with the speaker («דָּנָה: שָׁלוֹם!» / «Дана: Привет!»); exercises need the line alone
  const unspeak = (t: string) => t.replace(/^[^:\n]{1,16}:\s+/, "").trim()
  let section = ""
  for (const b of blocks) {
    if (b.type === "heading") section = String(b.text ?? "")
    // The warm-up repeats earlier lessons: not this lesson's material
    if (/разминк/i.test(section)) continue
    if (b.type === "table" && /словар/i.test(section)) {
      for (const row of (b.rows as string[][] | undefined) ?? []) {
        if (row[0]) vocabulary.push({ he: row[0], translit: row[1] ?? "", ru: row[2] ?? "" })
        // The «Пример» column: «הַחָתוּל יָשֵׁן — Кот спит»
        const [he, ru] = (row[3] ?? "").split(/\s+[—–-]\s+/)
        if (he && ru && /[א-ת]/.test(he)) phrases.push({ he: he.trim(), translit: "", ru: ru.trim() })
      }
    }
    if (b.type === "example" && b.he) {
      phrases.push({ he: unspeak(String(b.he)), translit: String(b.transliteration ?? ""), ru: unspeak(String(b.ru ?? "")) })
    }
  }
  return { vocabulary, phrases }
}

export function materialPromptBlock(m: LessonMaterial | null | undefined) {
  if (!m || (!m.vocabulary.length && !m.phrases.length)) return ""
  const words = m.vocabulary.map((w) => `${w.he} — ${w.ru}${w.translit ? ` (${w.translit})` : ""}`).join("; ")
  const phrases = m.phrases.map((p) => `${p.he} — ${p.ru}`).join("; ")
  return `\n\nМАТЕРИАЛ УРОКА (используй именно его, новых слов не вводи):\nСлова: ${words}${phrases ? `\nФразы: ${phrases}` : ""}`
}

export function asLessonMaterial(v: unknown): LessonMaterial | null {
  const m = v as Partial<LessonMaterial> | null
  if (!m || !Array.isArray(m.vocabulary) || !Array.isArray(m.phrases)) return null
  return { vocabulary: m.vocabulary, phrases: m.phrases }
}

// ── Exercises ────────────────────────────────────────────────────────────────
// Each lesson gets a mix of the site's exercise kinds. The mix is chosen here, not by the model:
// a few kinds that suit the level always, the rest drawn at random, so lessons differ from one another.

export type Kind =
  | "letter" | "vowels" | "match" | "choice" | "multi" | "listening" | "fill"
  | "sentence" | "order" | "translate" | "verb" | "error" | "dialogue" | "written"

// Easy → hard: the order exercises appear in a lesson
const KIND_ORDER: Kind[] = ["letter", "vowels", "match", "choice", "multi", "listening", "fill", "sentence", "order", "translate", "verb", "error", "dialogue", "written"]

const KIND_POOLS: Record<string, { core: Kind[]; rest: Kind[] }> = {
  ZERO: { core: ["match", "choice", "letter", "vowels"], rest: ["listening", "fill", "sentence", "multi", "translate", "order", "dialogue"] },
  ALEF: { core: ["match", "choice", "fill"], rest: ["letter", "vowels", "multi", "listening", "sentence", "translate", "verb", "error", "order", "dialogue", "written"] },
  ALEF_PLUS: { core: ["match", "choice", "fill"], rest: ["letter", "vowels", "multi", "listening", "sentence", "translate", "verb", "error", "order", "dialogue", "written"] },
  BET: { core: ["match", "fill", "translate"], rest: ["choice", "vowels", "multi", "listening", "sentence", "verb", "error", "order", "dialogue", "written"] },
  GIMEL: { core: ["match", "fill", "error"], rest: ["choice", "multi", "listening", "sentence", "translate", "verb", "order", "dialogue", "written"] },
}
// Lessons on the alphabet: the student knows only letters yet, so no translating words or phrases
const LETTER_POOL: { core: Kind[]; rest: Kind[] } = { core: ["letter", "vowels", "match", "choice"], rest: ["letter", "vowels", "multi", "order", "choice"] }
const poolFor = (level: string) => KIND_POOLS[level] ?? KIND_POOLS.GIMEL

/** A lesson about the letters themselves (by its title or topic) */
export function isLetterLesson(title: string, topic = "") {
  return /алфавит|букв|alphabet|אָ?לֶ?ף[\s-]?בֵּ?י?ת/i.test(`${title} ${topic}`)
}

/** Which kinds a lesson of `count` exercises gets, easy to hard; no kind twice until all have been used */
export function exerciseMix(count: number, level: string, hasPhrases: boolean, exclude: Kind[] = [], letters = false): Kind[] {
  const { core, rest } = letters ? LETTER_POOL : poolFor(level)
  const usable = (k: Kind) => (hasPhrases || k !== "sentence") && !exclude.includes(k)
  const picks = [...core, ...[...rest].sort(() => Math.random() - 0.5)].filter(usable)
  const extra: Kind[] = letters ? ["letter", "vowels", "choice", "multi"] : ["choice", "fill", "match", "translate"]
  const out = picks.slice(0, count)
  for (let i = 0; out.length < count; i++) out.push(extra[i % extra.length])
  return out.sort((a, b) => KIND_ORDER.indexOf(a) - KIND_ORDER.indexOf(b))
}

const KIND_RULES: Record<Kind, (p: LevelPlan, level: string) => string> = {
  letter: () => `kind "letter" («Работа с буквами»): question — вопрос по-русски о буквах из слов урока («Какая буква читается как «ш»?», «С какой буквы начинается слово «кот»?», «Какая буква — конечная форма?»); letters — 3–4 отдельные еврейские буквы; answer — одна из letters. Слово в вопросе — только по-русски, без иврита, иначе ответ виден.`,
  vowels: () => `kind "vowels" («Огласовки»): word — слово урока с полными огласовками; translationRu — его перевод; options — 3 варианта: сам word и 2 правдоподобных неверных; буквы во всех вариантах точно те же, что в word (ни одной буквы не добавлять и не убирать), меняются только огласовки. instructions — «Выберите слово с правильными огласовками».`,
  match: () => `kind "match" («Соответствие»): pairs — 4–6 пар {he: слово или короткая фраза урока на иврите, ru: перевод}. Все he и все ru разные.`,
  choice: (p) => `kind "choice" («Выбери ответ»): content.question + content.options (ровно ${p.options} варианта) + correctAnswer.answer — дословно один из options. Это может быть: слово на иврите → перевод; перевод → слово на иврите; фраза урока → её смысл; вопрос по грамматике урока. Вопрос не подсказывает ответ; неверные варианты — тоже слова этого урока; варианты без пояснений в скобках.`,
  multi: (p) => `kind "multi" («Несколько верных»): question — вопрос, у которого 2–3 верных ответа («Какие слова — женского рода?», «Какие фразы — приветствия?»); options — ${p.options + 1}–5 вариантов; answers — 2–3 верных, дословно из options; хотя бы один вариант неверный.`,
  listening: () => `kind "listening" («Аудирование»): transcript — короткий текст или диалог на иврите (2–4 предложения) только из слов урока; question — вопрос по-русски по содержанию; options — 3 варианта по-русски; answer — один из options. instructions — «Прослушайте (или прочитайте) текст и ответьте на вопрос».`,
  fill: (_p, level) => `kind "fill" («Заполни пропуск»): textHe — фраза на иврите, где 1–2 слова урока заменены на ___ (три подчёркивания); textRu — перевод всей фразы; answers — пропущенные слова по порядку пропусков (столько же, сколько ___ в textHe).${["ZERO", "ALEF", "ALEF_PLUS"].includes(level) ? " В instructions перечисли слова для вставки в перемешанном порядке плюс одно лишнее: «Вставьте слово: א, ב, ג»." : ""}`,
  sentence: () => `kind "sentence" («Составь предложение»): sentenceHe — одна из фраз урока, в которой не меньше 3 слов (если таких нет — короткая фраза из слов урока); translationRu — её перевод; instructions — «Соберите фразу из слов».`,
  order: () => `kind "order" («Расставь по порядку»): items — 3–6 коротких элементов на иврите в ПРАВИЛЬНОМ порядке (реплики мини-диалога, шаги действия, числа, дни недели — что подходит к теме); не меньше 3 элементов, даже если материала мало — тогда мини-диалог из 3 реплик на слова урока; instructions объясняет, по какому признаку расставить. Порядок должен быть однозначным.`,
  translate: () => `kind "translate" («Перевод»): direction — "ru-he" (с русского на иврит) или "he-ru"; source — слово или короткая фраза (1–4 слова) из урока; answer — перевод; alternatives — другие верные варианты (с артиклем и без, синонимы, другой род, если по-русски не ясно); hint — уточнение без ответа («мужской род») или пустая строка.`,
  verb: () => `kind "verb" («Форма глагола»): verb — настоящий глагол в инфинитиве (לִכְתֹּב, לָגוּר…): из урока, а если в уроке глаголов нет — самый простой глагол по теме (יֵשׁ, אֵין, זֶה — не глаголы); person — лицо и число по-русски («я (жен.)», «мы», «он»); tense — «настоящее», «прошедшее» или «будущее»; form — нужная форма; alternatives — другие верные написания (полное/неполное) или пустой массив.`,
  error: () => `kind "error" («Найди ошибку»): sentenceHe — фраза урока с ОДНОЙ типичной ошибкой русскоязычного ученика (род, число, артикль, предлог, форма глагола); wrongWord — слово с ошибкой точно как в sentenceHe; correctWord — исправленное слово; correctSentence — вся фраза без ошибки; hint — на что обратить внимание, без ответа. instructions — «Найдите ошибку и напишите это слово правильно».`,
  dialogue: () => `kind "dialogue" («Диалог»): context — по-русски, где и кто говорит; lines — 4–6 реплик {speaker — имя на иврите, text — реплика на иврите, isBlank, hint}. 1–2 реплики с isBlank: true — их ученик пишет сам: text — правильный ответ (1–4 слова из урока), hint — по-русски, что сказать («Скажите, как вас зовут»). У остальных реплик hint — пустая строка.`,
  written: (_p, level) => `kind "written" («Письменный ответ»): prompt — задание по-русски написать о себе по теме урока; minWords — ${({ ZERO: 3, ALEF: 5, ALEF_PLUS: 8, BET: 15 } as Record<string, number>)[level] ?? 30}; hints — 2–3 опорные фразы на иврите из урока; sampleAnswer — образец ответа на иврите. Это задание проверяет преподаватель.`,
}

export function exercisesPrompt(opts: { kinds: Kind[]; title: string; level: string; topic: string; material?: LessonMaterial | null; context?: string }) {
  const p = levelPlan(opts.level)
  const mix = opts.kinds
  const plan = mix.map((k, i) => `${i + 1}) kind "${k}"`).join("\n")
  const rules = [...new Set(mix)].map((k) => `- ${KIND_RULES[k](p, opts.level)}`).join("\n")
  if (isLetterLesson(opts.title, opts.topic)) return letterExercisesPrompt(opts, plan, rules)
  return `Методист по ивриту. Создай ${mix.length} упражнений для урока "${opts.title}" (уровень ${opts.level}) по теме "${opts.topic}".${materialPromptBlock(opts.material)}${opts.context ?? ""}

Заполни массив exercises строго в таком порядке — упражнения разных видов, от простого к сложному:
${plan}

Как устроен каждый вид:
${rules}

Для всех упражнений:
- titleRu — название вида задания (как в скобках выше) или короткое название без ответа; никогда не пиши в titleRu само слово, перевод или ответ;
- instructions — одно предложение по-русски: что сделать;
- explanation — правильный ответ с чтением русскими буквами (с ударением) и переводом;
- используй слова и фразы этого урока; если одного вида несколько — разные слова и разные вопросы;
- иврит с огласовками для уровней ZERO, ALEF, ALEF_PLUS, BET (кроме kind "letter" — там отдельные буквы);
- не сравнивай с английским языком.
${HEBREW_CHECKLIST}`
}

/** Exercises for a lesson on letters: practice of exactly what the lesson teaches, nothing the student cannot read yet */
function letterExercisesPrompt(opts: { kinds: Kind[]; title: string; level: string; topic: string; context?: string }, plan: string, rules: string) {
  return `Методист по ивриту. Создай ${opts.kinds.length} упражнений для урока АЛФАВИТА "${opts.title}" (тема "${opts.topic}").${opts.context ?? ""}

ВАЖНО: это урок по буквам. Ученик только учит буквы и ещё не знает слов иврита — переводить слова и фразы он не может.
Поэтому НИКАКИХ заданий на перевод и смысл слов и фраз. Тренируй только то, что даёт урок:
- буквы ЭТОГО урока (из названия урока; можно опираться на буквы, пройденные раньше по алфавиту): название буквы, какой звук она даёт, как выглядит;
- похожие буквы, которые путают (ב/כ, ד/ר, ה/ח/ת, ו/ז/ן, ג/נ, ס/ם, ע/צ), буквы с точкой и без (בּ/ב, כּ/כ, פּ/פ), шин и син (שׁ/שׂ);
- конечные формы букв (ך ם ן ף ץ) — если они есть среди букв урока;
- огласовки и чтение СЛОГОВ из букв урока (בָּ, מִי, שׁוֹ): как читается слог;
- чтение простых коротких слов из букв урока ВСЛУХ — только как читается, без перевода;
- порядок букв в алфавите.

Заполни массив exercises строго в таком порядке:
${plan}

Как устроен каждый вид (с поправкой на урок по буквам):
${rules}
- для урока по буквам: kind "match" — пары {he: буква или слог, ru: название буквы («алеф», «бет») или чтение слога русскими буквами («ба»)}; kind "choice" — вопросы «Какая буква читается как «м»?», «Как называется буква ש?», «Как читается слог לוֹ?», «Чем отличается ב от בּ?» — варианты: буквы, названия букв или чтение русскими буквами; kind "multi" — «Какие из букв — конечные формы?», «Какие буквы читаются как «к»?»; kind "order" — items: 3–6 букв урока в правильном алфавитном порядке, instructions — «Расставьте буквы в порядке алфавита»; kind "vowels" — word: слог или короткое слово из букв урока с огласовками, translationRu — его чтение русскими буквами (НЕ перевод), options — 3 варианта, различающиеся только огласовками.

Для всех упражнений:
- titleRu — название вида задания или короткое название без ответа;
- instructions — одно предложение по-русски: что сделать;
- explanation — правильный ответ и как он читается русскими буквами; без перевода слов;
- не используй буквы и слоги, которых нет в этом уроке и в пройденных до него буквах; разные упражнения — разные буквы и вопросы;
- не сравнивай с английским языком.
${HEBREW_CHECKLIST}`
}

export function flashcardsPrompt(opts: { count: number; title: string; level: string; topic: string; material?: LessonMaterial | null; context?: string }) {
  return `Методист по ивриту. Создай ${opts.count} словарных карточек для урока "${opts.title}" (уровень ${opts.level}) по теме "${opts.topic}".${materialPromptBlock(opts.material)}${opts.context ?? ""}

${opts.material?.vocabulary.length ? `Сначала карточки на ВСЕ слова урока, потом, если нужно добрать количество, — самые частотные слова этой же темы.` : `Слова: существительные, глаголы, прилагательные, устойчивые выражения по теме.`}
Для каждой карточки: wordHe (без огласовок), wordHeVowels (с огласовками), translationRu, transliteration (русскими буквами с ударением, например «хату́ль»), partOfSpeech (сущ./глаг./прил./нар./предл./выраж.), exampleHe (короткая фраза; лучше фраза из урока), exampleRu (перевод), exampleTranslit (чтение фразы русскими буквами с ударением).

${HEBREW_CHECKLIST}`
}
