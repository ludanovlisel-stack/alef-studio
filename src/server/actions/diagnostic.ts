"use server"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { revalidatePath } from "next/cache"
import { getAI } from "@/lib/ai"
import { shuffle } from "@/lib/shuffle"
import { LEVEL_DESCRIPTIONS } from "@/lib/diagnostic-levels"
import { DIAG_PASS, fillIsCorrect, sectionOf, weightedScore, type SectionResult } from "@/lib/diagnostic-format"
import { gradeWriting } from "@/server/services/diagnostic-ai"
import { spendDaily } from "@/server/services/ai-quota"

/** Written answers ChatGPT grades a day per student; beyond that the teacher grades them */
const WRITING_GRADES_PER_DAY = 10

const QUESTIONS_PER_LEVEL = 10

const LEVEL_ORDER = ["ZERO", "ALEF", "ALEF_PLUS", "BET", "GIMEL", "DALET", "HE"] as const
type HebrewLevel = (typeof LEVEL_ORDER)[number]

function nextLevel(level: HebrewLevel): HebrewLevel | null {
  const idx = LEVEL_ORDER.indexOf(level)
  return idx < LEVEL_ORDER.length - 1 ? LEVEL_ORDER[idx + 1] : null
}


type QuestionSeed = {
  textRu: string
  textHe: string | null
  options: string[]
  correctAnswer: string
  explanation: string
}

// Hardcoded fallback questions for each level (used when AI is unavailable)
const FALLBACK_QUESTIONS: Record<HebrewLevel, QuestionSeed[]> = {
  ZERO: [
    { textRu: "Что означает слово שָׁלוֹם?", textHe: "שָׁלוֹם", options: ["Мир, привет, до свидания", "Спасибо", "Доброе утро", "Добрый вечер"], correctAnswer: "Мир, привет, до свидания", explanation: "שָׁלוֹם (шалом) — универсальное слово: мир, привет и до свидания" },
    { textRu: "Как на иврите сказать «да»?", textHe: "כֵּן / לֹא", options: ["כֵּן", "לֹא", "תּוֹדָה", "שָׁלוֹם"], correctAnswer: "כֵּן", explanation: "כֵּן (кен) — да, לֹא (ло) — нет" },
    { textRu: "Что означает слово תּוֹדָה?", textHe: "תּוֹדָה", options: ["Спасибо", "Пожалуйста", "Извините", "Привет"], correctAnswer: "Спасибо", explanation: "תּוֹדָה (тода) — спасибо" },
    { textRu: "Как на иврите «доброе утро»?", textHe: "בֹּקֶר טוֹב", options: ["בֹּקֶר טוֹב", "עֶרֶב טוֹב", "לַיְלָה טוֹב", "צָהֳרַיִם טוֹבִים"], correctAnswer: "בֹּקֶר טוֹב", explanation: "בֹּקֶר טוֹב (бокер тов) — доброе утро" },
    { textRu: "Какая это буква еврейского алфавита: א?", textHe: "א", options: ["Алеф", "Бет", "Гимел", "Далет"], correctAnswer: "Алеф", explanation: "א — алеф, первая буква еврейского алфавита" },
    { textRu: "Что означает числительное אֶחָד?", textHe: "אֶחָד", options: ["Один", "Два", "Три", "Четыре"], correctAnswer: "Один", explanation: "אֶחָד (эхад) — один" },
    { textRu: "Как на иврите сказать «нет»?", textHe: "לֹא", options: ["לֹא", "כֵּן", "גַּם", "רַק"], correctAnswer: "לֹא", explanation: "לֹא (ло) — нет" },
    { textRu: "Что означает שְׁתַּיִם?", textHe: "שְׁתַּיִם", options: ["Два", "Три", "Пять", "Десять"], correctAnswer: "Два", explanation: "שְׁתַּיִם (штаим) — два" },
    { textRu: "Как на иврите «добрый вечер»?", textHe: "עֶרֶב טוֹב", options: ["עֶרֶב טוֹב", "בֹּקֶר טוֹב", "לַיְלָה טוֹב", "צָהֳרַיִם טוֹבִים"], correctAnswer: "עֶרֶב טוֹב", explanation: "עֶרֶב טוֹב (эрев тов) — добрый вечер" },
    { textRu: "Какая это буква еврейского алфавита: ב?", textHe: "ב", options: ["Бет", "Алеф", "Гимел", "Вав"], correctAnswer: "Бет", explanation: "ב — бет, вторая буква еврейского алфавита" },
  ],
  ALEF: [
    { textRu: "Что означает слово אִמָּא?", textHe: "אִמָּא", options: ["Мама", "Папа", "Брат", "Сестра"], correctAnswer: "Мама", explanation: "אִמָּא (има) — мама" },
    { textRu: "Как на иврите «папа»?", textHe: "אַבָּא", options: ["אַבָּא", "אָח", "אָחוֹת", "סָבָא"], correctAnswer: "אַבָּא", explanation: "אַבָּא (аба) — папа" },
    { textRu: "Какого цвета אָדֹם?", textHe: "אָדֹם", options: ["Красный", "Синий", "Зелёный", "Жёлтый"], correctAnswer: "Красный", explanation: "אָדֹם (адом) — красный" },
    { textRu: "Какой это день недели: יוֹם שֵׁנִי?", textHe: "יוֹם שֵׁנִי", options: ["Понедельник", "Вторник", "Среда", "Пятница"], correctAnswer: "Понедельник", explanation: "יוֹם שֵׁנִי (йом шени) — понедельник (буквально: «второй день»)" },
    { textRu: "Как сказать «я иду» (мужской род)?", textHe: "הוֹלֵךְ / הוֹלֶכֶת", options: ["הוֹלֵךְ", "הוֹלֶכֶת", "אוֹכֵל", "אוֹכֶלֶת"], correctAnswer: "הוֹלֵךְ", explanation: "הוֹלֵךְ (holech) — я/он иду/идёт (м.р.)" },
    { textRu: "Что означает אָח?", textHe: "אָח", options: ["Брат", "Сестра", "Дядя", "Дед"], correctAnswer: "Брат", explanation: "אָח (ах) — брат" },
    { textRu: "Как на иврите «белый» (для существительного м.р.)?", textHe: "לָבָן", options: ["לָבָן", "לְבָנָה", "שָׁחֹר", "אָדֹם"], correctAnswer: "לָבָן", explanation: "לָבָן (лаван) — белый (м.р.)" },
    { textRu: "Что такое יוֹם רִאשׁוֹן?", textHe: "יוֹם רִאשׁוֹן", options: ["Воскресенье", "Суббота", "Пятница", "Понедельник"], correctAnswer: "Воскресенье", explanation: "יוֹם רִאשׁוֹן (йом ришон) — воскресенье (первый день недели)" },
    { textRu: "Как сказать «я ем» (женский род)?", textHe: "אוֹכֶלֶת", options: ["אוֹכֶלֶת", "אוֹכֵל", "הוֹלֶכֶת", "הוֹלֵךְ"], correctAnswer: "אוֹכֶלֶת", explanation: "אוֹכֶלֶת (охелет) — я/она ем/ест (ж.р.)" },
    { textRu: "Что означает אָחוֹת?", textHe: "אָחוֹת", options: ["Сестра", "Брат", "Мама", "Тётя"], correctAnswer: "Сестра", explanation: "אָחוֹת (ахот) — сестра" },
  ],
  ALEF_PLUS: [
    { textRu: "Как сказать «я пошёл / я пошла» (прошедшее время)?", textHe: "הָלַכְתִּי", options: ["הָלַכְתִּי", "הָלַכְתְּ", "הָלַךְ", "הָלְכָה"], correctAnswer: "הָלַכְתִּי", explanation: "הָלַכְתִּי (халахти) — я пошёл/пошла (биньян קל, прошедшее)" },
    { textRu: "Что означает слово רֹאשׁ?", textHe: "רֹאשׁ", options: ["Голова", "Рука", "Нога", "Глаз"], correctAnswer: "Голова", explanation: "רֹאשׁ (рош) — голова" },
    { textRu: "Как сказать «я поела» (женский род)?", textHe: "אָכַלְתִּי", options: ["אָכַלְתִּי", "אָכַל", "אָכְלָה", "תֹּאכְלִי"], correctAnswer: "אָכַלְתִּי", explanation: "אָכַלְתִּי (ахалти) — я поел/поела (общая форма для м. и ж.р. 1 л. ед.ч.)" },
    { textRu: "Что означает יָד?", textHe: "יָד", options: ["Рука", "Нога", "Голова", "Глаз"], correctAnswer: "Рука", explanation: "יָד (яд) — рука" },
    { textRu: "Как на иврите «вчера»?", textHe: "אֶתְמוֹל", options: ["אֶתְמוֹל", "הַיּוֹם", "מָחָר", "עַכְשָׁו"], correctAnswer: "אֶתְמוֹל", explanation: "אֶתְמוֹל (этмоль) — вчера" },
    { textRu: "Что означает עַיִן?", textHe: "עַיִן", options: ["Глаз", "Ухо", "Нос", "Рот"], correctAnswer: "Глаз", explanation: "עַיִן (айин) — глаз" },
    { textRu: "Как сказать «я работал/а»?", textHe: "עָבַדְתִּי", options: ["עָבַדְתִּי", "עוֹבֵד", "עָבַד", "יַעֲבֹד"], correctAnswer: "עָבַדְתִּי", explanation: "עָבַדְתִּי (авадти) — я работал/а (прошедшее время)" },
    { textRu: "Что означает רֶגֶל?", textHe: "רֶגֶל", options: ["Нога", "Рука", "Голова", "Спина"], correctAnswer: "Нога", explanation: "רֶגֶל (рэгэль) — нога" },
    { textRu: "Как на иврите «утром» (по утрам)?", textHe: "בַּבֹּקֶר", options: ["בַּבֹּקֶר", "בָּעֶרֶב", "בַּלַּיְלָה", "בַּצָּהֳרַיִם"], correctAnswer: "בַּבֹּקֶר", explanation: "בַּבֹּקֶר (ба-бокер) — по утрам/утром" },
    { textRu: "Как сказать «я спал/а»?", textHe: "יָשַׁנְתִּי", options: ["יָשַׁנְתִּי", "יָשֵׁן", "יְשֵׁנָה", "אִישַׁן"], correctAnswer: "יָשַׁנְתִּי", explanation: "יָשַׁנְתִּי (яшанти) — я спал/а (прошедшее время)" },
  ],
  BET: [
    { textRu: "Как правильно сказать «большая библиотека»?", textHe: "סֵפֶר גָּדוֹל / סִפְרִיָּה גְּדוֹלָה", options: ["סִפְרִיָּה גְּדוֹלָה", "סִפְרִיָּה גָּדוֹל", "סֵפֶר גְּדוֹלָה", "סֵפֶר גָּדוֹל"], correctAnswer: "סִפְרִיָּה גְּדוֹלָה", explanation: "Прилагательные согласуются в роде и числе: גְּדוֹלָה — ж.р. к слову סִפְרִיָּה (библиотека, ж.р.)" },
    { textRu: "Как образуется мн.ч. слова סֵפֶר (книга, м.р.)?", textHe: "סֵפֶר", options: ["סְפָרִים", "סְפָרוֹת", "סְפָרִין", "סֵפֶרִים"], correctAnswer: "סְפָרִים", explanation: "סְפָרִים (сфарим) — книги; мужской род обычно принимает окончание -ים" },
    { textRu: "Как образуется мн.ч. слова יַלְדָּה (девочка)?", textHe: "יַלְדָּה", options: ["יְלָדוֹת", "יְלָדִים", "יַלְדּוֹת", "יְלָדִין"], correctAnswer: "יְלָדוֹת", explanation: "יְלָדוֹת (йладот) — девочки; женский род принимает окончание -וֹת" },
    { textRu: "Что означает конструкция בֵּית-סֵפֶר?", textHe: "בֵּית-סֵפֶר", options: ["Школа", "Библиотека", "Книжный магазин", "Университет"], correctAnswer: "Школа", explanation: "בֵּית-סֵפֶר — буквально «дом книги», школа; это конструкция נסמך (смихут)" },
    { textRu: "Как сказать «моя книга»?", textHe: "הַסֵּפֶר שֶׁלִּי", options: ["הַסֵּפֶר שֶׁלִּי", "הַסֵּפֶר שֶׁלּוֹ", "הַסֵּפֶר שֶׁלָּהּ", "הַסֵּפֶר שֶׁלָּנוּ"], correctAnswer: "הַסֵּפֶר שֶׁלִּי", explanation: "שֶׁלִּי (шели) — мой/моя; конструкция שֶׁל + местоимение" },
    { textRu: "Как будет «красивая девочка»?", textHe: "יַלְדָּה יָפָה", options: ["יַלְדָּה יָפָה", "יַלְדָּה יָפֶה", "יֶלֶד יָפֶה", "יֶלֶד יָפָה"], correctAnswer: "יַלְדָּה יָפָה", explanation: "יָפָה (яфа) — ж.р. от יָפֶה (красивый); прилагательное согласуется с существительным" },
    { textRu: "Как образуется мн.ч. слова עִיר (город, ж.р.)?", textHe: "עִיר", options: ["עָרִים", "עִירוֹת", "עִירִים", "עָרוֹת"], correctAnswer: "עָרִים", explanation: "עָרִים (арим) — города; исключение: слово женского рода, но принимает мужское окончание мн.ч." },
    { textRu: "Как сказать «маленькая машина»?", textHe: "מְכוֹנִית קְטַנָּה", options: ["מְכוֹנִית קְטַנָּה", "מְכוֹנִית קָטָן", "מְכוֹנִית גְּדוֹלָה", "מְכוֹנִית קְטַן"], correctAnswer: "מְכוֹנִית קְטַנָּה", explanation: "מְכוֹנִית — машина (ж.р.); קְטַנָּה — маленькая (ж.р.)" },
    { textRu: "Что такое конструкция נסמך (смихут)?", textHe: null, options: ["Два существительных, где первое зависит от второго", "Прилагательное и существительное", "Глагол в прошедшем времени", "Местоимение и существительное"], correctAnswer: "Два существительных, где первое зависит от второго", explanation: "Смихут: בֵּית-סֵפֶר (школа), דְּלַת הַבַּיִת (дверь дома) — конструкция «Х из Y»" },
    { textRu: "Как сказать «высокий мальчик»?", textHe: "יֶלֶד גָּבֹהַּ", options: ["יֶלֶד גָּבֹהַּ", "יֶלֶד גְּבוֹהָה", "יַלְדָּה גָּבֹהַּ", "יַלְדָּה גְּבוֹהָה"], correctAnswer: "יֶלֶד גָּבֹהַּ", explanation: "גָּבֹהַּ (гавоах) — высокий (м.р.); יֶלֶד — мальчик (м.р.)" },
  ],
  GIMEL: [
    { textRu: "К какому биньяну относится глагол לְדַבֵּר?", textHe: "לְדַבֵּר", options: ["פִּיעֵל", "קַל", "הִפְעִיל", "נִפְעַל"], correctAnswer: "פִּיעֵל", explanation: "לְדַבֵּר (говорить) — биньян פִּיעֵל; признак: удвоение средней корневой буквы" },
    { textRu: "Что означает глагол לְהַכִין?", textHe: "לְהַכִין", options: ["Готовить", "Показывать", "Рассказывать", "Писать"], correctAnswer: "Готовить", explanation: "לְהַכִין (леhакин) — готовить, биньян הִפְעִיל" },
    { textRu: "Как сказать «она говорила»?", textHe: "דִּבְּרָה", options: ["דִּבְּרָה", "דִּבֵּר", "אֲדַבֵּר", "תְּדַבֵּר"], correctAnswer: "דִּבְּרָה", explanation: "דִּבְּרָה (диббера) — она говорила, биньян פִּיעֵל, ж.р., прошедшее время" },
    { textRu: "Какую частицу ставят перед прямым дополнением в иврите?", textHe: "אֶת", options: ["אֶת", "שֶׁל", "עִם", "אֶל"], correctAnswer: "אֶת", explanation: "אֶת (эт) — частица прямого дополнения; например: אֲנִי רוֹאֶה אֶת הַכֶּלֶב" },
    { textRu: "Что означает לְהַרְאוֹת?", textHe: "לְהַרְאוֹת", options: ["Показывать", "Видеть", "Смотреть", "Слышать"], correctAnswer: "Показывать", explanation: "לְהַרְאוֹת (леhаръот) — показывать, биньян הִפְעִיל" },
    { textRu: "Как сказать «его книга»?", textHe: "הַסֵּפֶר שֶׁלּוֹ", options: ["הַסֵּפֶר שֶׁלּוֹ", "הַסֵּפֶר שֶׁלִּי", "הַסֵּפֶר שֶׁלָּהּ", "הַסֵּפֶר שֶׁלָּנוּ"], correctAnswer: "הַסֵּפֶר שֶׁלּוֹ", explanation: "שֶׁלּוֹ (шело) — его; конструкция שֶׁל + суффикс" },
    { textRu: "Что означает לְסַפֵּר?", textHe: "לְסַפֵּר", options: ["Рассказывать", "Считать", "Писать", "Читать"], correctAnswer: "Рассказывать", explanation: "לְסַפֵּר (лесапер) — рассказывать, биньян פִּיעֵל" },
    { textRu: "Как сказать «я приготовил/а»?", textHe: "הֵכַנְתִּי", options: ["הֵכַנְתִּי", "מְכִין", "יָכִין", "לְהַכִין"], correctAnswer: "הֵכַנְתִּי", explanation: "הֵכַנְתִּי (hеканти) — я приготовил/а, биньян הִפְעִיל, прошедшее время" },
    { textRu: "Как сказать «я вижу его»?", textHe: "אֲנִי רוֹאֶה אוֹתוֹ", options: ["אֲנִי רוֹאֶה אוֹתוֹ", "אֲנִי רוֹאֶה הוּא", "אֲנִי רוֹאֶה שֶׁלּוֹ", "אֲנִי רוֹאֶה עִמּוֹ"], correctAnswer: "אֲנִי רוֹאֶה אוֹתוֹ", explanation: "אוֹתוֹ (ото) — его (прямое дополнение); частица אֶת + суффикс" },
    { textRu: "Что означает לְבַצֵּעַ?", textHe: "לְבַצֵּעַ", options: ["Выполнять", "Решать", "Объяснять", "Понимать"], correctAnswer: "Выполнять", explanation: "לְבַצֵּעַ (лева-цеа) — выполнять, осуществлять, биньян פִּיעֵל" },
  ],
  DALET: [
    { textRu: "К какому биньяну относится форма נִכְתַּב?", textHe: "נִכְתַּב", options: ["נִפְעַל", "פִּיעֵל", "הִפְעִיל", "קַל"], correctAnswer: "נִפְעַל", explanation: "נִכְתַּב (никтав) — был написан, биньян נִפְעַל; страдательный залог от קַל" },
    { textRu: "Как строится условное предложение «если» в иврите?", textHe: "אִם + future", options: ["אִם + будущее время", "כִּי + прошедшее время", "אֲשֶׁר + настоящее время", "אַף עַל פִּי + инфинитив"], correctAnswer: "אִם + будущее время", explanation: "אִם (им) + будущее время: אִם תָּבוֹא, אֶתְקַשֵּׁר — если придёшь, позвоню" },
    { textRu: "Как сказать «было написано»?", textHe: "נִכְתַּב", options: ["נִכְתַּב", "כָּתַב", "יִכְתֹּב", "כָּתוּב"], correctAnswer: "נִכְתַּב", explanation: "נִכְתַּב (никтав) — было написано, биньян נִפְעַל, прошедшее время" },
    { textRu: "Что означает нисхождение «פּוּעַל»?", textHe: "פּוּעַל", options: ["Страдательный залог от פִּיעֵל", "Страдательный залог от הִפְעִיל", "Деятельный залог", "Возвратный залог"], correctAnswer: "Страдательный залог от פִּיעֵל", explanation: "פּוּעַל (пуаль) — страдательный залог от פִּיעֵל; например: דּוּבַּר (было сказано)" },
    { textRu: "Что означает слово אֲשֶׁר в придаточном предложении?", textHe: "אֲשֶׁר", options: ["Который/что", "Поэтому", "Несмотря на", "Если"], correctAnswer: "Который/что", explanation: "אֲשֶׁר (ашер) — который/что; книжный/формальный вариант שֶׁ-" },
    { textRu: "Что означает кִּיוָּן שֶׁ?", textHe: "כֵּיוָן שֶׁ", options: ["Поскольку/так как", "Если только", "Несмотря на то что", "После того как"], correctAnswer: "Поскольку/так как", explanation: "כֵּיוָן שֶׁ (кейван ше) — поскольку, так как; причинный союз" },
    { textRu: "Что означает нПИМ «נֶאֱמַר»?", textHe: "נֶאֱמַר", options: ["Было сказано", "Скажу", "Он сказал", "Говорили"], correctAnswer: "Было сказано", explanation: "נֶאֱמַר (нэемар) — было сказано, биньян נִפְעַל от אמר" },
    { textRu: "Что означает кִּי в придаточном предложении?", textHe: "כִּי", options: ["Что/потому что", "Если", "Который", "Хотя"], correctAnswer: "Что/потому что", explanation: "כִּי (ки) — что/потому что; очень частый союз в иврите" },
    { textRu: "Как сказать «мы встретились»?", textHe: "נִפְגַּשְׁנוּ", options: ["נִפְגַּשְׁנוּ", "פָּגַשְׁנוּ", "הִפְגַּשְׁנוּ", "מִתְפַּגְּשִׁים"], correctAnswer: "נִפְגַּשְׁנוּ", explanation: "נִפְגַּשְׁנוּ (нифгашну) — мы встретились, биньян נִפְעַל от פגש" },
    { textRu: "Как сказать «если ты придёшь, я позвоню»?", textHe: "אִם תָּבוֹא, אֶתְקַשֵּׁר", options: ["אִם תָּבוֹא, אֶתְקַשֵּׁר", "אִם בָּאתָ, הִתְקַשַּׁרְתִּי", "כִּי תָּבוֹא, אֶתְקַשֵּׁר", "אֶתְקַשֵּׁר אִם תָּבוֹא"], correctAnswer: "אִם תָּבוֹא, אֶתְקַשֵּׁר", explanation: "Условное предложение: אִם + будущее + запятая + будущее" },
  ],
  HE: [
    { textRu: "Что такое «שֵׁם פֹּעַל» (шем поаль)?", textHe: "שֵׁם פֹּעַל", options: ["Отглагольное существительное", "Причастие", "Инфинитив", "Деепричастие"], correctAnswer: "Отглагольное существительное", explanation: "שֵׁם פֹּעַל — отглагольное существительное (например: כְּתִיבָה — написание, от כתב)" },
    { textRu: "Что означает слово נִיהוּל?", textHe: "נִיהוּל", options: ["Управление/менеджмент", "Строительство", "Образование", "Развитие"], correctAnswer: "Управление/менеджмент", explanation: "נִיהוּל (нихуль) — управление, менеджмент; от биньяна פִּיעֵל глагола ניהל" },
    { textRu: "Что означает идиома לָשִׂים לֵב?", textHe: "לָשִׂים לֵב", options: ["Обращать внимание", "Думать глубоко", "Быть добрым", "Работать усердно"], correctAnswer: "Обращать внимание", explanation: "לָשִׂים לֵב (ласим лев) — обращать внимание; буквально «класть сердце»" },
    { textRu: "Какой биньян הוּצַג?", textHe: "הוּצַג", options: ["הׇפְעַל", "פּוּעַל", "נִפְעַל", "הִתְפַּעֵל"], correctAnswer: "הׇפְעַל", explanation: "הוּצַג (хуцаг) — был представлен/показан; биньян הׇפְעַל (страдательный от הִפְעִיל)" },
    { textRu: "Что означает слово מֻפְלָא?", textHe: "מֻפְלָא", options: ["Удивительный/замечательный", "Простой", "Опасный", "Скучный"], correctAnswer: "Удивительный/замечательный", explanation: "מֻפְלָא (муфла) — удивительный, замечательный; от биньяна הִפְעִיל, пассивное причастие" },
    { textRu: "Что означает идиома הָלַכְתִּי שְׁבִי?", textHe: "הָלַכְתִּי שְׁבִי", options: ["Был восхищён/влюблён", "Потерялся", "Устал", "Убежал"], correctAnswer: "Был восхищён/влюблён", explanation: "הָלַכְתִּי שְׁבִי (халахти шви) — был восхищён, очарован; буквально «пошёл в плен»" },
    { textRu: "Что означает слово מֶמְשָׁלָה?", textHe: "מֶמְשָׁלָה", options: ["Правительство", "Парламент", "Суд", "Армия"], correctAnswer: "Правительство", explanation: "מֶמְשָׁלָה (мэмшала) — правительство; от корня משל (управлять)" },
    { textRu: "Что такое «פּוֹעֵל בֵּינוֹנִי» (поэль бейнони)?", textHe: "פּוֹעֵל בֵּינוֹנִי", options: ["Причастие/форма настоящего времени", "Деепричастие", "Инфинитив", "Страдательный залог"], correctAnswer: "Причастие/форма настоящего времени", explanation: "פּוֹעֵל בֵּינוֹנִי (поэль бейнони) — причастие, используемое как настоящее время: כּוֹתֵב, הוֹלֵךְ" },
    { textRu: "Что означает зАт омэрэт (זאת אוֹמֶרֶת)?", textHe: "זֹאת אוֹמֶרֶת", options: ["То есть/это значит", "Несмотря на это", "После этого", "Поэтому"], correctAnswer: "То есть/это значит", explanation: "זֹאת אוֹמֶרֶת (зот омэрет) — то есть, иными словами; буквально «это говорит»" },
    { textRu: "Что означает слово הִתְמוֹדְדוּת?", textHe: "הִתְמוֹדְדוּת", options: ["Противостояние/борьба", "Сотрудничество", "Образование", "Строительство"], correctAnswer: "Противостояние/борьба", explanation: "הִתְמוֹדְדוּת (ѓитмодедут) — противостояние, борьба; отглагольное существительное от הִתְפַּעֵל" },
  ],
}

function isGoodSeed(q: unknown): q is QuestionSeed {
  if (!q || typeof q !== "object") return false
  const s = q as Record<string, unknown>
  const options = Array.isArray(s.options) ? s.options.filter((o): o is string => typeof o === "string" && o.trim() !== "") : []
  return typeof s.textRu === "string" && s.textRu.trim() !== ""
    && options.length === 4 && new Set(options).size === 4
    && typeof s.correctAnswer === "string" && options.includes(s.correctAnswer)
}

async function ensureDiagnosticQuestions(level: HebrewLevel): Promise<boolean> {
  const count = await db.diagnosticQuestion.count({
    where: { level: level as never, isActive: true },
  })
  // The teacher's own set stands as it is (she may keep more or fewer than 10); questions are made only for an empty level
  if (count > 0) return true

  // Try AI generation first; fall back to hardcoded questions if unavailable
  let questions: QuestionSeed[] | null = null

  try {
    const ai = getAI()
    const response = await ai.messages.create({
      model: "claude-sonnet-5-5",
      max_tokens: 4000,
      messages: [
        {
          role: "user",
          content: `Ты — опытный преподаватель иврита. Создай ровно 10 тестовых вопросов для диагностики уровня иврита.

Уровень: ${level}
Описание уровня: ${LEVEL_DESCRIPTIONS[level]}

Требования:
- Каждый вопрос — с 4 вариантами ответа на русском языке
- Только один правильный ответ
- Вопрос на русском языке, тестируемое слово или фраза на иврите — в поле textHe
- Вопросы разного типа: перевод слова, перевод фразы, выбор правильной формы глагола, грамматика
- Уровень сложности строго соответствует уровню

Верни ТОЛЬКО JSON (без лишнего текста):
{
  "questions": [
    {
      "textRu": "Что означает слово ...?",
      "textHe": "...",
      "options": ["вариант1", "вариант2", "вариант3", "вариант4"],
      "correctAnswer": "вариант1",
      "explanation": "краткое объяснение"
    }
  ]
}`,
        },
      ],
    })

    const text = response.content[0].type === "text" ? response.content[0].text : ""
    const jsonMatch = text.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      const data = JSON.parse(jsonMatch[0]) as { questions?: unknown }
      // Only well-formed questions: four different options, the right answer among them
      const good = (Array.isArray(data.questions) ? data.questions : []).filter(isGoodSeed)
      if (good.length >= QUESTIONS_PER_LEVEL / 2) questions = good.slice(0, QUESTIONS_PER_LEVEL)
    }
  } catch {
    // AI unavailable — use fallback below
  }

  // Fall back to hardcoded questions if AI failed or returned nothing
  if (!questions || questions.length === 0) {
    questions = FALLBACK_QUESTIONS[level] ?? null
  }

  if (!questions || questions.length === 0) return false

  let questionNum = count + 1
  for (const q of questions) {
    await db.diagnosticQuestion.create({
      data: {
        level: level as never,
        questionNum: questionNum++,
        type: "SINGLE_CHOICE",
        textRu: q.textRu,
        textHe: q.textHe ?? null,
        options: q.options,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation ?? null,
        isActive: true,
      },
    })
  }
  return true
}

export async function startDiagnostic() {
  const session = await auth()
  if (!session?.user || session.user.role !== "STUDENT") {
    return { success: false, error: "Нет доступа" }
  }

  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
  })
  if (!student) return { success: false, error: "Профиль не найден" }

  // Check if there's already an in-progress session
  const existing = await db.diagnosticSession.findFirst({
    where: { studentId: student.id, status: "IN_PROGRESS" },
  })
  if (existing) return { success: true, data: { sessionId: existing.id } }

  // Pre-generate ZERO level questions before showing the first question
  await ensureDiagnosticQuestions("ZERO")

  const diagnosticSession = await db.diagnosticSession.create({
    data: {
      studentId: student.id,
      currentLevel: "ZERO",
      status: "IN_PROGRESS",
    },
  })

  // Create first attempt for ZERO level
  const attempt = await db.diagnosticAttempt.create({
    data: {
      sessionId: diagnosticSession.id,
      level: "ZERO",
      questionOrder: 1,
      total: QUESTIONS_PER_LEVEL,
    },
  })

  return { success: true, data: { sessionId: diagnosticSession.id, attemptId: attempt.id } }
}

export async function getDiagnosticQuestion(sessionId: string) {
  const session = await auth()
  if (!session?.user) return null

  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
  })
  if (!student) return null

  const diagSession = await db.diagnosticSession.findFirst({
    where: { id: sessionId, studentId: student.id },
    include: {
      attempts: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: { answers: true },
      },
    },
  })

  if (!diagSession || diagSession.status !== "IN_PROGRESS") return null

  const currentAttempt = diagSession.attempts[0]
  if (!currentAttempt) return null

  const questions = await levelQuestions(currentAttempt.level as HebrewLevel)
  const answered = new Set(currentAttempt.answers.map((a) => a.questionId))
  const index = questions.findIndex((q) => !answered.has(q.id))
  if (index < 0) return null
  const question = questions[index]
  const section = sectionOf(question.section)

  return {
    sessionId: diagSession.id,
    attemptId: currentAttempt.id,
    level: currentAttempt.level,
    questionNumber: index + 1,
    totalQuestions: questions.length,
    question: {
      id: question.id,
      type: question.type,
      section,
      passage: section === "READING" ? question.passage : null,
      textRu: question.textRu,
      textHe: question.textHe,
      // Only the choices of a choice question: a fill-in keeps its accepted answers in options, they stay on the server
      options: question.type !== "FILL_BLANK" && question.type !== "WRITTEN" && Array.isArray(question.options)
        ? shuffle(question.options as string[]) : null,
    },
  }
}

export async function submitDiagnosticAnswer(
  sessionId: string,
  attemptId: string,
  questionId: string,
  answer: string
) {
  const session = await auth()
  if (!session?.user || session.user.role !== "STUDENT") {
    return { success: false, error: "Нет доступа" }
  }

  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
  })
  if (!student) return { success: false, error: "Профиль не найден" }

  // The attempt must be the current one of this student's own test
  const current = await db.diagnosticAttempt.findFirst({
    where: { id: attemptId, sessionId, completedAt: null, session: { studentId: student.id, status: "IN_PROGRESS" } },
    include: { answers: { select: { questionId: true } } },
  })
  if (!current) return { success: false, error: "Тест уже завершён — обновите страницу" }
  if (current.answers.some((a) => a.questionId === questionId)) return { success: false, error: "Ответ на этот вопрос уже принят" }

  const question = await db.diagnosticQuestion.findUnique({
    where: { id: questionId },
  })
  if (!question || question.level !== current.level) return { success: false, error: "Вопрос не найден" }

  const isWriting = question.type === "WRITTEN"
  const text = answer.trim().slice(0, isWriting ? 3000 : 300)
  if (!text) return { success: false, error: "Напишите ответ" }

  // Claim the answer first, under a lock on this attempt: two answers sent at once can't both be graded (and paid for)
  const claimed = await db.$transaction(async (tx) => {
    await tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${attemptId}))`
    const dup = await tx.diagnosticAnswer.findFirst({ where: { attemptId, questionId }, select: { id: true } })
    if (dup) return null
    return tx.diagnosticAnswer.create({
      data: { attemptId, questionId, answer: text, isCorrect: false, points: null, feedback: null },
      select: { id: true },
    })
  })
  if (!claimed) return { success: false, error: "Ответ на этот вопрос уже принят" }

  let isCorrect = false
  let points: number | null = null
  let feedback: string | null = null
  if (isWriting && !(await spendDaily("diag-writing", session.user.id, WRITING_GRADES_PER_DAY))) {
    feedback = "Лимит проверок ChatGPT на сегодня исчерпан — оцените этот текст сами."
  } else if (isWriting) {
    // ChatGPT grades the text for this level; the teacher sees the text, the grade and the note, and can change the level
    try {
      const graded = await gradeWriting(current.level as HebrewLevel, {
        textRu: question.textRu, textHe: question.textHe, criteria: question.correctAnswer,
      }, text)
      points = graded.score
      feedback = graded.comment
      isCorrect = graded.score >= DIAG_PASS
    } catch (e) {
      console.error("[diagnostic] writing not graded", e instanceof Error ? e.message : e)
      feedback = "ChatGPT не проверил этот текст — оцените его сами."
    }
  } else if (question.type === "FILL_BLANK") {
    isCorrect = fillIsCorrect(text, question.correctAnswer, Array.isArray(question.options) ? (question.options as string[]) : [])
  } else {
    isCorrect = text.toLowerCase() === question.correctAnswer.trim().toLowerCase()
  }

  await db.diagnosticAnswer.update({ where: { id: claimed.id }, data: { isCorrect, points, feedback } })

  const attempt = await db.diagnosticAttempt.findUnique({
    where: { id: attemptId },
    include: { answers: { include: { question: { select: { section: true, type: true } } } } },
  })
  if (!attempt) return { success: false, error: "Попытка не найдена" }

  const levelTotal = await levelSize(attempt.level as HebrewLevel)
  if (attempt.answers.length >= levelTotal) {
    // Level complete: points out of 100 by the weights of the exam parts; from 50 the student moves on
    const parts: SectionResult[] = attempt.answers.map((a) => {
      const sec = sectionOf(a.question.section)
      if (a.question.type === "WRITTEN") return { section: sec, got: (a.points ?? 0) / 100, max: a.points === null ? 0 : 1 }
      return { section: sec, got: a.isCorrect ? 1 : 0, max: 1 }
    })
    const score = weightedScore(parts)
    const passed = score >= DIAG_PASS

    await db.diagnosticAttempt.update({
      where: { id: attemptId },
      data: { score, total: 100, passed, completedAt: new Date() },
    })

    const diagSession = await db.diagnosticSession.findUnique({ where: { id: sessionId } })
    if (!diagSession) return { success: false, error: "Сессия не найдена" }

    if (passed) {
      const next = nextLevel(diagSession.currentLevel as HebrewLevel)
      if (next && (await ensureDiagnosticQuestions(next))) {
        await db.diagnosticSession.update({
          where: { id: sessionId },
          data: { currentLevel: next as never },
        })
        const newAttempt = await db.diagnosticAttempt.create({
          data: { sessionId, level: next as never, questionOrder: attempt.questionOrder + 1, total: 100 },
        })
        return {
          success: true,
          data: { levelCompleted: true, passed: true, score, nextLevel: next, nextAttemptId: newAttempt.id, isFinished: false },
        }
      }
    }

    // Failed this level, or there is no level above: the test ends here
    const finalLevel = diagSession.currentLevel
    await finalizeDiagnostic(sessionId, student.id, finalLevel as HebrewLevel)
    return {
      success: true,
      data: { levelCompleted: true, passed, score, isFinished: true, finalLevel },
    }
  }

  return {
    success: true,
    data: {
      isCorrect,
      isWriting,
      explanation: isWriting ? null : question.explanation,
      correctAnswer: isWriting || isCorrect ? null : question.correctAnswer,
      levelCompleted: false,
      isFinished: false,
    },
  }
}

async function finalizeDiagnostic(
  sessionId: string,
  studentId: string,
  finalLevel: HebrewLevel
) {
  await db.diagnosticSession.update({
    where: { id: sessionId },
    data: {
      status: "COMPLETED",
      finalLevel: finalLevel as never,
      completedAt: new Date(),
    },
  })

  await db.studentProfile.update({
    where: { id: studentId },
    data: { currentLevel: finalLevel as never },
  })

  revalidatePath("/student")
  revalidatePath("/student/diagnostic")
}

/** How many questions a level asks: all its active questions */
async function levelSize(level: HebrewLevel) {
  return db.diagnosticQuestion.count({ where: { level: level as never, isActive: true } })
}

/** The level's active questions in the order of the exam: language, reading, writing */
async function levelQuestions(level: HebrewLevel) {
  const rows = await db.diagnosticQuestion.findMany({
    where: { level: level as never, isActive: true },
    orderBy: [{ questionNum: "asc" }, { createdAt: "asc" }],
  })
  const order = { LANGUAGE: 0, READING: 1, WRITING: 2 }
  return rows
    .map((q, i) => ({ q, i }))
    .sort((a, b) => order[sectionOf(a.q.section)] - order[sectionOf(b.q.section)] || a.i - b.i)
    .map((x) => x.q)
}
