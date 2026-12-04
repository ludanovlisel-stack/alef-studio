// The Israeli school curriculum in Hebrew (חינוך לשוני / עברית: הבנה, הבעה ולשון) by grade, and the bagrut in לשון.
// Sources: pop.education.gov.il (חטיבת ביניים — נושאים נלמדים: לשון; חטיבה עליונה — בחינות בגרות 281/282).
// The Ministry sets milestones for the end of grades ב, ד and ו only, so the split of the primary grades is approximate:
// the teacher can always write her own topic.

export interface SchoolTopic {
  id: string
  /** Russian name for the teacher */
  title: string
  /** The Hebrew term as it is called at school */
  he: string
  /** For bagrut topics: the part of the exam */
  track?: "common" | "syntax" | "forms"
}

export const GRADE_LETTERS = ["א", "ב", "ג", "ד", "ה", "ו", "ז", "ח", "ט", "י", "יא", "יב"] as const

/** "ג" for 3; an empty string for an unknown grade */
export function gradeLetter(grade: number | null | undefined) {
  return grade && grade >= 1 && grade <= 12 ? GRADE_LETTERS[grade - 1] : ""
}

/** "3 класс (ג)" */
export function gradeLabel(grade: number | null | undefined) {
  return grade && grade >= 1 && grade <= 12 ? `${grade} класс (${gradeLetter(grade)})` : "класс не выбран"
}

export type BagrutTrack = "syntax" | "forms"
export const BAGRUT_TRACKS: Record<BagrutTrack, { title: string; he: string }> = {
  syntax: { title: "Синтаксис", he: "תחביר" },
  forms: { title: "Морфология", he: "מערכת הצורות" },
}

export function normalizeTrack(v: unknown): BagrutTrack | null {
  return v === "syntax" || v === "forms" ? v : null
}

const t = (id: string, title: string, he: string): SchoolTopic => ({ id, title, he })

export const GRADE_TOPICS: Record<number, SchoolTopic[]> = {
  1: [
    t("g1-letters", "Буквы и звуки", "אותיות וצלילים"),
    t("g1-nikud", "Огласовки: гласные звуки", "ניקוד ותנועות"),
    t("g1-syllables", "Чтение слогов и слов", "קריאת הברות ומילים"),
    t("g1-final", "Конечные буквы ך ם ן ף ץ", "אותיות סופיות"),
    t("g1-sentence", "Первое предложение и точка", "משפט ונקודה"),
    t("g1-story", "Понимание короткого рассказа", "הבנת סיפור קצר"),
  ],
  2: [
    t("g2-fluency", "Беглое чтение с огласовками", "שטף קריאה"),
    t("g2-gender", "Мужской и женский род", "זכר ונקבה"),
    t("g2-number", "Единственное и множественное число", "יחיד ורבים"),
    t("g2-punct", "Точка, вопросительный и восклицательный знак", "סימני פיסוק"),
    t("g2-questions", "Вопросительные слова", "מילות שאלה"),
    t("g2-story", "Рассказ: герои, место, время", "דמויות, מקום וזמן בסיפור"),
    t("g2-writing", "Пишем 3–4 предложения", "כתיבת קטע קצר"),
  ],
  3: [
    t("g3-parts", "Части речи: существительное, глагол, прилагательное", "שם עצם, פועל, שם תואר"),
    t("g3-agreement", "Согласование существительного и прилагательного", "התאמה במין ובמספר"),
    t("g3-synonyms", "Синонимы и антонимы", "מילים נרדפות והפכים"),
    t("g3-ha", "Определённый артикль ה", "ה הידיעה"),
    t("g3-punct", "Запятая и кавычки", "פסיק ומירכאות"),
    t("g3-main-idea", "Главная мысль текста", "רעיון מרכזי"),
    t("g3-info", "Информационный текст", "טקסט מידעי"),
  ],
  4: [
    t("g4-root", "Корень и семья слов", "שורש ומשפחת מילים"),
    t("g4-tenses", "Времена глагола", "עבר, הווה, עתיד"),
    t("g4-persons", "Глагол по лицам", "נטיית הפועל בגופים"),
    t("g4-prepositions", "Предлоги и их формы", "מילות יחס ונטייתן"),
    t("g4-smichut", "Сопряжённое сочетание", "סמיכות"),
    t("g4-dictionary", "Работа со словарём", "שימוש במילון"),
    t("g4-paragraph", "Абзац и заголовок", "פסקה וכותרת"),
  ],
  5: [
    t("g5-binyanim", "Знакомство с биньянами", "היכרות עם הבניינים"),
    t("g5-active-passive", "Действительный и страдательный залог", "פעיל וסביל"),
    t("g5-speech", "Прямая и косвенная речь", "דיבור ישיר ועקיף"),
    t("g5-otiyot", "Служебные буквы", "אותיות השימוש"),
    t("g5-connectors", "Слова-связки", "מילות קישור"),
    t("g5-persons-writing", "Текст от разных лиц", "כתיבה בגופים שונים"),
    t("g5-compare", "Сравнение в тексте", "השוואה"),
  ],
  6: [
    t("g6-binyanim", "Биньяны и их значение", "הבניינים ומשמעותם"),
    t("g6-mishkal", "Модели имён", "משקלי שם"),
    t("g6-numbers", "Числительные: количественные и порядковые", "שם המספר: מונה וסודר"),
    t("g6-spelling", "Правописание без огласовок", "כתיב מלא"),
    t("g6-logic", "Связки и логические отношения", "מילות קישור ויחסים לוגיים"),
    t("g6-argument", "Мнение и аргументы", "טקסט טיעוני: עמדה ונימוקים"),
    t("g6-summary", "Краткое изложение", "סיכום"),
  ],
  7: [
    t("g7-verb", "Введение в глагол: корень, биньян, время, лицо", "מבוא לפועל"),
    t("g7-binyanim", "Биньяны: правильные глаголы", "הבניינים בגזרת השלמים"),
    t("g7-shem-poal", "Инфинитив и отглагольное имя", "שם הפועל ושם הפעולה"),
    t("g7-families", "Семьи слов", "משפחות מילים"),
    t("g7-simple", "Простое предложение: подлежащее и сказуемое", "המשפט הפשוט: נושא ונשוא"),
    t("g7-parts", "Части речи", "חלקי הדיבר"),
    t("g7-summary", "Информационный текст и изложение", "טקסט מידעי וסיכום"),
  ],
  8: [
    t("g8-murhav", "Расширенное сказуемое", "נשוא מורחב"),
    t("g8-mashlim", "Дополнения глагола", "משלים הפועל: מושא ישיר ועקיף"),
    t("g8-shemani", "Именное предложение и связка", "המשפט השמני והאוגד"),
    t("g8-root-pattern", "Корень и модель у имени", "שורש ותבנית בשם"),
    t("g8-suffix", "Суффиксы имён", "צורן סופי"),
    t("g8-active-passive", "Действительный и страдательный залог", "פעיל וסביל"),
    t("g8-argument", "Аргументированный текст", "טקסט טיעוני"),
  ],
  9: [
    t("g9-adverbials", "Обстоятельства", "תיאורים: זמן, מקום, סיבה, תכלית, אופן"),
    t("g9-levai", "Определение и приложение", "לוואי ותמורה"),
    t("g9-complex", "Сложноподчинённое предложение", "המשפט המורכב: עיקרי ופסוקית"),
    t("g9-subordinators", "Подчинительные союзы", "מילות שעבוד"),
    t("g9-compound", "Сложносочинённое предложение", "המשפט המחובר והמאוחה"),
    t("g9-analysis", "Синтаксический разбор", "ניתוח תחבירי"),
    t("g9-numbers", "Числительные", "שם המספר"),
    t("g9-merge", "Письмо по двум текстам: начало", "כתיבה ממזגת"),
  ],
  10: [
    t("g10-reading", "Понимание статьи", "הבנת הנקרא: מאמר עיוני"),
    t("g10-nonlinear", "Таблицы и диаграммы", "טקסט בלתי רציף"),
    t("g10-merge", "Письмо по двум текстам", "כתיבה ממזגת"),
    t("g10-argument", "Статья-мнение", "מאמר עמדה"),
    t("g10-numbers", "Числительные", "שם המספר"),
    t("g10-otiyot", "Служебные буквы и предлоги", "אותיות השימוש ומילות היחס"),
    t("g10-syntax", "Повторение синтаксиса", "חזרה: תחביר"),
    t("g10-forms", "Повторение морфологии", "חזרה: מערכת הצורות"),
  ],
  11: [
    t("g11-reading", "Понимание нескольких текстов", "הבנת הנקרא: כמה טקסטים"),
    t("g11-merge", "Письмо по двум текстам", "כתיבה ממזגת"),
    t("g11-argument", "Статья-мнение", "מאמר עמדה"),
    t("g11-numbers", "Числительные", "שם המספר"),
    t("g11-prepositions", "Предлоги", "מילות היחס"),
  ],
  12: [
    t("g12-reading", "Понимание нескольких текстов", "הבנת הנקרא: כמה טקסטים"),
    t("g12-merge", "Письмо по двум текстам", "כתיבה ממזגת"),
    t("g12-numbers", "Числительные", "שם המספר"),
    t("g12-otiyot", "Служебные буквы", "אותיות השימוש"),
  ],
}

const b = (id: string, title: string, he: string, track: SchoolTopic["track"]): SchoolTopic => ({ id, title, he, track })

/** The bagrut in Hebrew (שאלון 281): understanding and writing, the common language questions, then syntax or forms */
export const BAGRUT_TOPICS: SchoolTopic[] = [
  b("bg-reading", "Понимание текстов: статья, энциклопедия, мнение", "הבנת הנקרא", "common"),
  b("bg-nonlinear", "Таблица, диаграмма, карикатура", "טקסט בלתי רציף ובלתי מילולי", "common"),
  b("bg-merge", "Письмо по двум текстам (150–250 слов)", "כתיבה ממזגת", "common"),
  b("bg-numbers", "Числительные", "שם המספר", "common"),
  b("bg-otiyot", "Служебные буквы", "אותיות השימוש", "common"),
  b("bg-prepositions", "Предлоги", "מילות היחס", "common"),

  b("sx-parts", "Части речи", "חלקי הדיבר", "syntax"),
  b("sx-simple", "Подлежащее, сказуемое, связка", "נושא, נשוא ואוגד", "syntax"),
  b("sx-mashlim", "Дополнения", "מושא ומשלים", "syntax"),
  b("sx-adverbials", "Обстоятельства", "תיאורים", "syntax"),
  b("sx-levai", "Определение и приложение", "לוואי ותמורה", "syntax"),
  b("sx-kolel", "Однородные члены", "חלקים כוללים", "syntax"),
  b("sx-special", "Неопределённо-личное и безличное предложение", "משפט סתמי, כוללני וחסר נושא", "syntax"),
  b("sx-complex", "Сложноподчинённое: виды придаточных", "המשפט המורכב: סוגי פסוקיות", "syntax"),
  b("sx-compound", "Сложносочинённое и מאוחה", "המשפט המחובר והמאוחה", "syntax"),
  b("sx-logic", "Логические отношения и связки", "יחסים לוגיים ומילות קישור", "syntax"),
  b("sx-transform", "Преобразования предложений", "המרות: פעיל־סביל, מורכב־פשוט", "syntax"),

  b("fm-root", "Корень и биньян", "שורש ובניין", "forms"),
  b("fm-binyanim", "Значения биньянов", "תפקידי הבניינים: פעיל, סביל, חוזר, גורם", "forms"),
  b("fm-shlemim", "Правильные глаголы и гортанные", "גזרת השלמים והגרוניות", "forms"),
  b("fm-nachim", "Слабые корни: ע\"ו/ע\"י, ל\"י, פ\"י/פ\"ו", "גזרות נחות", "forms"),
  b("fm-chaserim", "Выпадающие корни: פ\"נ и כפולים", "גזרות חסרות וכפולות", "forms"),
  b("fm-shem-poal", "Инфинитив и отглагольное имя", "שם הפועל ושם הפעולה", "forms"),
  b("fm-mishkal", "Модели имён", "משקלי השם", "forms"),
  b("fm-linear", "Суффиксы: линейное словообразование", "תצורה קווית: צורן סופי", "forms"),
  b("fm-other", "Сложение основ, аббревиатуры, заимствования", "הלחם בסיסים, ראשי תיבות ושאילה", "forms"),
  b("fm-beinoni", "Бейнони: глагол или имя", "הבינוני", "forms"),
]

export function bagrutTopicsFor(track: BagrutTrack | null) {
  return BAGRUT_TOPICS.filter((x) => x.track === "common" || !track || x.track === track)
}

export function findTopic(id: string | null | undefined): SchoolTopic | null {
  if (!id) return null
  for (const list of [...Object.values(GRADE_TOPICS), BAGRUT_TOPICS]) {
    const hit = list.find((x) => x.id === id)
    if (hit) return hit
  }
  return null
}
