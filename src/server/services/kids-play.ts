import { db } from "@/server/db"
import { createTts, MAX_TTS_CHARS, storedTts } from "@/server/services/tts"
import { openaiJson } from "@/lib/openai"
import { talkAudioKey } from "@/lib/talk"
import { cyrillicTranslit } from "@/lib/reading"
import type { KidsWord } from "@/lib/kids"
import {
  PAINT_PARTS, PLAY_ARTS, playOf, playUnvoiced, playWords, type CasePlay, type Clue, type LetterGame, type KidsPlayLesson, type PlayArt, type PlayData, type RacePlay, type Say, type SayBoth, type ShopPlay, type StoryPlay, type Suspect, type WordGamePlay,
} from "@/lib/kids-play"
import type { MissionPlay } from "@/lib/mission-play"
import { missionPlayOf } from "@/lib/missions"

/* The texts of the play lessons are written by ChatGPT: one paid request for a lesson. Whatever a program can work out
   by itself (who has what in a case, so that exactly one suspect is left) is not left to the model. */

/** The letter games need no texts: the alphabet is in the code. A mission is a plan with every line in its place, written once */
type WrittenKind = Exclude<KidsPlayLesson["kind"], LetterGame | MissionPlay["kind"]>

/** family — a tale about people at home; cafe — the role game at a table instead of a stall. Both keep all the given words */
export interface PlayRequest { kind: WrittenKind; plot: string; words: KidsWord[]; place?: "family" | "cafe" | "road" }

const str = { type: "string" } as const, bool = { type: "boolean" } as const
const arr = (items: unknown) => ({ type: "array", items })
const obj = (p: Record<string, unknown>) => ({ type: "object", additionalProperties: false, required: Object.keys(p), properties: p })
const pick = (...v: string[]) => ({ type: "string", enum: v })
const say = { he: str, translit: str, ru: str }
const both = { ...say, heF: str, translitF: str }
const word = obj({ ...say, emoji: str })
const choice = arr(obj({ ...say, correct: bool }))
const art = pick(...PLAY_ARTS)

/** The words of a word game are the teacher's own list: the model writes only what is said */
const game = (key: string, p: Record<string, unknown>) => obj({ title: str, intro: str, [key]: arr(obj({ ...p, line: obj(say) })), end: obj(say) })

const SCHEMAS: Record<WrittenKind, Record<string, unknown>> = {
  story: obj({ title: str, words: arr(word), pages: arr(obj({ ru: str, art, here: arr(str), lines: arr(obj({ who: str, ...say })), task: pick("none", "say", "guess"), answer: str, shake: bool })) }),
  case: obj({
    title: str, story: str, words: arr(word), culprit: str, suspects: arr(obj({ name: str, emoji: str })),
    clues: arr(obj({ place: str, art, witness: str, ask: str, questions: choice, answer: obj(say), trait: str, has: bool })),
    endingRu: str, endingLine: obj(say),
  }),
  shop: obj({
    title: str, goods: arr(word), customers: arr(obj({ name: str, emoji: str, line: obj(say), order: arr(str), thanks: obj(say), replies: choice })),
    want: obj(both), phrases: arr(obj(both)), lists: arr(arr(str)),
  }),
  race: obj({ title: str, words: arr(word), questions: arr(obj({ ...both, emoji: str })), actions: arr(obj({ ...say, emoji: str })) }),
  hunt: game("finds", { word: str }),
  salad: game("orders", { order: arr(str) }),
  paint: game("asks", { part: pick(...Object.keys(PAINT_PARTS)), color: str }),
  rocket: game("cargo", { emoji: str, n: { type: "integer" } }),
  lost: game("kids", { name: str, emoji: str, lost: str, here: str }),
}

const GAME = `
- title — короткое название по-русски. intro — рассказчик по-русски, 2 коротких предложения: что случилось и что делать; к ребёнку на «ты», без слов, которые выдают мальчика или девочку («нашёл», «готова»).`

const RULES = `ПРАВИЛА ДЛЯ ИВРИТА
- Живой современный иврит, как говорят дети в Израиле. Предложения из 2–5 слов.
- he — полные огласовки, грамотно; согласуй род и число (כֶּלֶב גָּדוֹל, פָּרָה גְּדוֹלָה; יֵשׁ לוֹ, но יֵשׁ לָהּ).
- translit — чтение русскими буквами с ударением (знак ́ над ударной гласной): «ани́ роцэ́ тапу́ах». Только русские буквы. ה = «х», ח и כ = «х».
- ru — естественный русский перевод, как сказал бы ребёнок, а не дословный.
- Слова из списка пиши точно так же, как в списке. Там, где просят назвать слово из words (here, answer, trait, order, lists), повторяй его he буква в букву.
- emoji — ровно один знак, у разных слов разные.
ПЕРЕД ОТВЕТОМ перечитай каждую фразу на иврите: огласовки, род, чтение, перевод. Если в огласовке сомневаешься, возьми другую, простую фразу.`

const TASKS: Record<WrittenKind, string> = {
  story: `Напиши сказку для детей 6–8 лет, которые ещё не читают на иврите. Рассказчик говорит по-русски, герои — на иврите. Главный герой — лисёнок (мальчик).
- words: все гости сказки, 6 животных из списка. Лисёнка в words нет.
- pages: 18–20 страниц. ru — 1–2 коротких предложения рассказчика: тепло, с юмором, со звуками («тук-тук», «бум!»). Каждый приход гостя рассказан по-новому: погода, время дня, звук, настроение.
- К каждому гостю три страницы подряд:
  1) стук: лисёнок спрашивает (один и тот же повторяющийся вопрос на иврите, чтобы дети его запомнили), task "say";
  2) голос за дверью: гость называет себя и одной фразой говорит о себе, task "guess", answer — слово гостя. В ru не называй гостя и не подсказывай;
  3) лисёнок приглашает его войти, task "say". Мужской и женский род разные: животному мужского рода — одна форма, женского — другая.
- Гостей пять, шестое животное из words остаётся только как неверная картинка. Последний гость самый большой: после него страница, где дом шатается (shake true, task "none").
- Последние две страницы: друзья вместе находят добрый выход и радуются, task "say".
- here — слова гостей, которые УЖЕ внутри в начале страницы (на странице "guess" нового гостя в here ещё нет, на следующей он уже есть).
- lines — 1–2 реплики; who — кто говорит, по-русски («Лисёнок», «Голос за дверью»). Для "say" последняя реплика — та, которую повторит ребёнок за лисёнка.
- art — картинка места: home для дома, park для двора. answer пустой, если task не "guess".`,
  case: `Напиши детектив для детей 9–12 лет, которые начинают читать на иврите. Преступление доброе и смешное, разгадка — приятный сюрприз.
- words: 7 предметов или животных из списка, которые могут быть у мальчика.
- suspects: 6 мальчиков, короткие израильские имена русскими буквами, emoji — лица, все разные. culprit — имя виновника, точно как в suspects.
- clues: 4 улики в разных местах. ask — по-русски, что нужно узнать у свидетеля (без перевода самого вопроса). questions — 3 вопроса на иврите, верный один; неверные — тоже настоящие вопросы, но о другом. answer — ответ свидетеля на иврите: есть ли у виновника предмет trait (has true — есть, false — нет). Все четыре trait разные; has false ровно у одной улики. Ответы разные по форме, но смысл однозначный. Виновник назван «он» (הוּא, לוֹ), имени свидетель не знает.
- witness — кто свидетель, по-русски, с маленькой буквы. place — место по-русски.
- story — завязка по-русски, 2–3 предложения. endingRu — развязка по-русски, 2 предложения, с именем виновника. endingLine — что он говорит на иврите в конце.`,
  shop: `Напиши ролевую игру «лавка на рынке» для детей 7–12 лет. Сначала ребёнок продавец, потом покупатель.
- goods: ровно 8 товаров из списка.
- customers: 5 разных покупателей с характером (emoji — человек). line — просьба на иврите; каждый просит по-своему, не одной и той же фразой, но понятно. order — что положить в корзину, каждый товар по одной штуке: у первых двух по одному товару, у третьего и четвёртого по два, у пятого три. В line названы все товары из order и никакие другие. Род глагола — по покупателю.
- thanks — что говорит довольный покупатель, у всех разное. replies — 2–3 ответа продавца, верный один и вежливый; неверные — настоящие фразы, которые сюда совсем не подходят.
- want — начало просьбы, после которого ребёнок назовёт товар («Я хочу…»), he заканчивается многоточием. phrases — 5 фраз, полезных покупателю.
- lists — 4 списка покупок: 1, 2, 2 и 3 товара.
- heF и translitF — как это говорит девочка; если так же, пустая строка.`,
  race: `Напиши задания для настольной игры на двоих (ребёнок и взрослый или друг) с кубиком. Возраст 7–12 лет.
- words: 18 слов из списка, из разных тем.
- questions: 8 простых вопросов на «ты», на которые легко ответить одной фразой и по-разному (есть ли у тебя, что ты любишь, что ты хочешь). he — мальчику, heF и translitF — девочке; если так же, пустая строка.
- actions: 8 весёлых движений, которые можно сделать у экрана дома. Форма одна и та же для мальчика и девочки (инфинитив: לִקְפֹּץ), можно с добавкой («прыгать как обезьяна»).
- title — короткое весёлое название.`,
  hunt: `Напиши фразы для игры «ночь в зоопарке» для детей 6–8 лет, которые ещё не читают на иврите. Темно, ребёнок слышит голос и ищет зверя фонариком.
- finds: по одной фразе на КАЖДОЕ слово списка, порядок от лёгкого к трудному. word — слово. line — зверь говорит о себе на иврите: называет себя этим словом и добавляет что-то одно простое и смешное (какой он, что любит, что умеет). Фразы разные по строению, род верный.
- end — «спокойной ночи» всем зверям одной фразой.`,
  salad: `Напиши фразы повара для игры «фруктовый салат» для детей 6–8 лет, которые ещё не читают на иврите. Ребёнок кладёт фрукты в миску в том порядке, в каком их назвал повар.
- orders: 7 просьб. Фруктов по порядку: 1, 1, 2, 2, 3, 3, 4; вместе встречаются все слова списка. order — слова в том порядке, в каком они звучат в line. line — живая просьба повара, каждый раз по-новому («нам нужен…», «теперь…», «сначала… а потом…»), называет все фрукты из order и никакие другие. Формы просьбы одинаковы для мальчика и девочки.
- end — «приятного аппетита» и что салат вкусный.`,
  paint: `Напиши фразы для игры-раскраски «остров без красок» для детей 6–8 лет, которые ещё не читают на иврите.
- asks: ровно 10, каждая часть картинки (part) и каждый цвет списка (color) по одному разу. Цвета смешные и неожиданные разрешены, но море, солнце и дерево обычного цвета. line — короткая фраза на иврите, где названы эта часть и её цвет («הַגַּג אָדֹם»), цвет в нужном роде и числе. Части: ${Object.entries(PAINT_PARTS).map(([k, v]) => `${k} — ${v}`).join(", ")}.
- end — восхищение красивой картиной.`,
  rocket: `Напиши фразы командира для игры «запуск ракеты» для детей 6–8 лет, которые учат счёт от 1 до 10 на иврите.
- cargo: 6 грузов. n — сколько штук, от 2 до 10, все разные, от малого к большому. emoji — что грузим. line — фраза командира с числом и предметом. Предметы ТОЛЬКО женского рода, чтобы числа звучали так, как в списке слов (שָׁלוֹשׁ בָּנָנוֹת); с двумя — שְׁתֵּי. Предметы детям понятны и разные.
- end — радостная фраза при взлёте.`,
  lost: `Напиши фразы для игры «бюро находок» для детей 6–8 лет, которые ещё не читают на иврите. Дети приходят и рассказывают, какую игрушку потеряли.
- kids: 7 детей, мальчики и девочки, короткие израильские имена русскими буквами, emoji — лица детей. lost — слово потерянной игрушки, у всех разные. line — что говорит ребёнок на иврите, род по ребёнку.
- У первых четырёх в line одна игрушка, here — пустая строка. У последних трёх две игрушки: одна у ребёнка есть (here), другой нет (lost): «יֵשׁ לִי כַּדּוּר, אֵין לִי דֻּבִּי».
- Игрушка из here ещё лежит на полке: её не теряет никто из детей, пришедших раньше.
- end — весёлое «всё нашлось».`,
}

const WORD_GAMES: string[] = ["hunt", "salad", "paint", "rocket", "lost"]

/** The same two games in another place */
const PLACES = {
  family: `Напиши сказку для детей 6–8 лет, которые ещё не читают на иврите. Рассказчик говорит по-русски, герои — на иврите. Лисёнок (мальчик) гостит в человеческой семье, готов ужин, а все разбрелись по дому. Лисёнок ищет каждого и зовёт к столу.
- words: ВСЕ слова списка, без изменений.
- pages: 18–20 страниц. ru — 1–2 коротких предложения рассказчика: тепло, с юмором, со звуками. Каждого находят по-новому: шорох, запах, смех, свет под дверью.
- Находят шестерых людей. К каждому три страницы подряд: 1) лисёнок спрашивает «кто здесь?» одной и той же фразой на иврите, task "say"; 2) голос называет себя словом из списка и говорит о себе одно простое, task "guess", answer — это слово; в ru не называй человека и не подсказывай; 3) лисёнок зовёт его к столу, task "say", форма по роду.
- Последние две страницы: все за столом, в репликах звучат семья, объятие и любовь, task "say".
- here — слова тех, кого УЖЕ нашли к началу страницы. lines — 1–2 реплики; who — кто говорит, по-русски («Лисёнок», «Голос»). Для "say" последняя реплика — та, которую повторит ребёнок за лисёнка.
- art — home для дома, park для двора. shake всегда false. answer пустой, если task не "guess".`,
  cafe: `Напиши ролевую игру «кафе у моря» для детей 6–8 лет, которые ещё не читают на иврите. Сначала ребёнок официант, потом гость кафе.
- goods: ВСЕ слова списка, без изменений.
- customers: 5 разных гостей с характером (emoji — человек). line — заказ на иврите; каждый заказывает по-своему, но понятно и коротко. order — что принести, каждое блюдо по одному: у первых двух по одному, у третьего и четвёртого по два, у пятого три. В line названы все блюда из order и никакие другие. Род глагола — по гостю.
- thanks — что говорит довольный гость, у всех разное. replies — 2–3 ответа официанта, верный один и вежливый; неверные — настоящие фразы, которые сюда совсем не подходят.
- want — начало заказа, после которого ребёнок назовёт блюдо, he заканчивается многоточием. phrases — 5 фраз, полезных гостю кафе.
- lists — 4 заказа ребёнка: 1, 2, 2 и 3 блюда.
- heF и translitF — как это говорит девочка; если так же, пустая строка.`,
  road: `${TASKS.race}
- Гонка идёт через всю страну, с гор до Эйлата. words — ВСЕ слова списка, без изменений: это транспорт. Вопросы — про дорогу и путешествия, движения — как едет, плывёт и летит разный транспорт.`,
}

export function playPrompt(o: PlayRequest) {
  return `Ты методист по ивриту для русскоязычных детей. ${o.place ? PLACES[o.place] : TASKS[o.kind]}${WORD_GAMES.includes(o.kind) ? GAME : ""}

ЗАМЫСЕЛ УЧИТЕЛЯ
${o.plot}

СЛОВА, КОТОРЫЕ ДЕТИ УЖЕ ПРОХОДЯТ
${o.words.map((w) => `${w.he} — ${w.translit} — ${w.ru} ${w.emoji}`).join("\n")}

${RULES}`
}

/* ---------- Cleaning ---------- */

const s = (v: unknown) => String(v ?? "").trim().normalize("NFC")
const letters = (v: string) => v.normalize("NFD").replace(/[֑-ׇ]/g, "").trim()
const asSay = (x: Say): Say => ({ he: s(x.he), translit: cyrillicTranslit(s(x.translit)), ru: s(x.ru) })
const asBoth = (x: SayBoth): SayBoth => {
  const p = { ...asSay(x), heF: s(x.heF), translitF: cyrillicTranslit(s(x.translitF)) }
  return p.heF === p.he ? { ...p, heF: "", translitF: "" } : p
}
const asWord = (x: KidsWord): KidsWord => ({ ...asSay(x), emoji: s(x.emoji) })
const asChoice = <T extends Say & { correct: boolean }>(x: T) => ({ ...asSay(x), correct: x.correct === true })

/** A word named in a text is one of the lesson's words, whatever the order of its marks */
function finder(words: KidsWord[]) {
  return (he: string) => {
    const w = words.find((x) => x.he === s(he)) ?? words.find((x) => letters(x.he) === letters(he))
    if (!w) throw new Error(`Слова «${he}» нет среди слов урока`)
    return w.he
  }
}

/**
 * Who has what: everybody gets the same number of things, every clue rules somebody out and only the culprit is left.
 * The innocent leave one by one along the clues, two at the first ones when there are more people than clues.
 */
export function dealTraits(names: string[], guilty: string, clues: Pick<Clue, "trait" | "has">[], words: string[], each = 4): Record<string, string[]> {
  const spare = words.filter((w) => !clues.some((c) => c.trait === w))
  const fill = (set: string[], from: number) => {
    for (let i = 0; set.length < each && i < spare.length; i++) set.push(spare[(from + i) % spare.length])
    return words.filter((w) => set.includes(w))
  }
  const out: Record<string, string[]> = { [guilty]: fill(clues.filter((c) => c.has).map((c) => c.trait), 0) }
  names.filter((n) => n !== guilty).forEach((n, i) => {
    const leaves = i % clues.length
    const set = clues.flatMap((c, k) => (k < leaves ? c.has : k === leaves ? !c.has : (i + k + Math.floor(i / clues.length)) % 2 === 0) ? [c.trait] : [])
    out[n] = fill(set, i + 1)
  })
  return out
}

type Raw = Record<string, never> & { [k: string]: unknown }

export function cleanPlay({ kind, words: given, place }: Pick<PlayRequest, "kind" | "words" | "place">, raw: Raw): KidsPlayLesson {
  if (kind === "story") {
    const r = raw as unknown as { title: string; words: KidsWord[]; pages: Array<{ ru: string; art: PlayArt; here: string[]; lines: Array<Say & { who: string }>; task: "none" | "say" | "guess"; answer: string; shake: boolean }> }
    const words = place ? given : r.words.map(asWord), find = finder(words)
    return {
      kind, title: s(r.title), hero: "Лисёнок", words,
      pages: r.pages.map((p) => ({
        ru: s(p.ru), art: p.art, here: p.here.map(find), lines: p.lines.map((l) => ({ who: s(l.who), ...asSay(l) })),
        task: p.task === "guess" ? { kind: "guess", answer: find(p.answer) } : { kind: p.task }, shake: p.shake,
      })),
    } satisfies StoryPlay
  }
  if (kind === "case") {
    const r = raw as unknown as { title: string; story: string; words: KidsWord[]; culprit: string; suspects: Suspect[]; clues: Clue[]; endingRu: string; endingLine: Say }
    const words = r.words.map(asWord), find = finder(words)
    const clues = r.clues.map((c) => ({ place: s(c.place), art: c.art, witness: s(c.witness), ask: s(c.ask), questions: c.questions.map(asChoice), answer: asSay(c.answer), trait: find(c.trait), has: c.has }))
    const names = r.suspects.map((x) => s(x.name))
    if (!names.includes(s(r.culprit))) throw new Error("Виновника нет среди подозреваемых")
    const traits = dealTraits(names, s(r.culprit), clues, words.map((w) => w.he))
    return { kind, title: s(r.title), story: s(r.story), words, suspects: r.suspects.map((x) => ({ name: s(x.name), emoji: s(x.emoji), traits: traits[s(x.name)] })), clues, ending: { ru: s(r.endingRu), line: asSay(r.endingLine) } } satisfies CasePlay
  }
  if (kind === "shop") {
    const r = raw as unknown as ShopPlay
    const goods = place ? given : r.goods.map(asWord), find = finder(goods)
    return {
      kind, title: s(r.title), place: place === "cafe" ? "кафе" : "рынок", art: place === "cafe" ? "cafe" : "market", goods, want: asBoth(r.want), phrases: r.phrases.map(asBoth), lists: r.lists.map((l) => l.map(find)),
      customers: r.customers.map((c) => ({ name: s(c.name), emoji: s(c.emoji), line: asSay(c.line), order: c.order.map(find), thanks: asSay(c.thanks), replies: c.replies.map(asChoice) })),
    } satisfies ShopPlay
  }
  if (kind === "race") {
    const r = raw as unknown as RacePlay
    return {
      kind, title: s(r.title), words: place ? given : r.words.map(asWord), ...(place === "road" && { road: true }),
      questions: r.questions.map((q) => ({ ...asBoth(q), emoji: s(q.emoji) })), actions: r.actions.map((a) => ({ ...asSay(a), emoji: s(a.emoji) })),
    } satisfies RacePlay
  }
  const r = { ...raw, kind } as unknown as WordGamePlay, find = finder(given)
  const base = { title: s(r.title), intro: s(r.intro), words: given, end: r.end && asSay(r.end) }
  const line = <T extends { line: Say }>(x: T) => ({ ...x, line: asSay(x.line) })
  if (r.kind === "hunt") return { ...base, kind: "hunt", finds: r.finds.map((x) => ({ ...line(x), word: find(x.word) })) }
  if (r.kind === "salad") return { ...base, kind: "salad", orders: r.orders.map((x) => ({ ...line(x), order: x.order.map(find) })) }
  if (r.kind === "paint") return { ...base, kind: "paint", asks: r.asks.map((x) => ({ ...line(x), color: find(x.color) })) }
  if (r.kind === "rocket") return { ...base, kind: "rocket", cargo: r.cargo.map((x) => ({ ...line(x), emoji: s(x.emoji) })) }
  const kids = r.kids.map((x) => ({ ...line(x), name: s(x.name), emoji: s(x.emoji), lost: find(x.lost), here: x.here ? find(x.here) : null }))
  // a toy somebody still has is on the shelf as a trap: whoever lost the same one comes later
  for (const k of [...kids]) {
    const early = kids.findIndex((x) => x.lost === k.here), now = kids.indexOf(k)
    if (early >= 0 && early < now) kids.splice(now, 0, ...kids.splice(early, 1))
  }
  return { ...base, kind: "lost", kids }
}

/** One paid request. The raw answer comes back too: a small slip can be put right without paying again */
export async function askPlay(o: PlayRequest): Promise<Raw> {
  const { text, stopReason } = await openaiJson({ prompt: playPrompt(o), schema: SCHEMAS[o.kind], maxTokens: 12000, effort: "medium" })
  if (stopReason === "refusal") throw new Error("ChatGPT отказался это писать. Попробуйте переформулировать замысел.")
  if (stopReason === "max_tokens") throw new Error("Ответ ChatGPT оборвался. Попробуйте ещё раз.")
  return JSON.parse(text) as Raw
}

/** Where a game is kept: a lesson has a column for it, a mission has it inside its content */
export type PlayPlace = "lesson" | "mission"
export async function readPlay(id: string, place: PlayPlace): Promise<PlayData | null> {
  if (place === "lesson") return playOf((await db.kidsLesson.findUnique({ where: { id }, select: { play: true } }))?.play)
  return missionPlayOf((await db.kidsMission.findUnique({ where: { id }, select: { content: true } }))?.content)
}
export async function writePlay(id: string, place: PlayPlace, play: PlayData, head: { title?: string; emoji?: string; sortOrder?: number; isActive?: boolean } = {}) {
  if (place === "lesson") { await db.kidsLesson.update({ where: { id }, data: { ...head, play: play as never, ...(head.title && { words: playWords(play.play) as never }) } }); return }
  const { content } = await db.kidsMission.findUniqueOrThrow({ where: { id }, select: { content: true } })
  await db.kidsMission.update({ where: { id }, data: { ...head, content: { ...(content as object), play } as never } })
}

/** Voices up to `batch` phrases that have no recording yet; a phrase voiced before anywhere on the site is free */
export async function voicePlayBatch(id: string, batch: number, place: PlayPlace = "lesson"): Promise<{ done: number; left: number }> {
  const read = () => readPlay(id, place)
  const data = await read()
  if (!data) return { done: 0, left: 0 }
  const waiting = playUnvoiced(data).filter((x) => x.length <= MAX_TTS_CHARS)
  const made = (await Promise.all(waiting.slice(0, batch).map(async (x) => {
    const url = (await storedTts(x, "nova")) ?? (await createTts(x, "nova"))
    return url ? ([talkAudioKey(x), url] as const) : null
  }))).filter((x) => !!x)
  // Read again: the text may have been corrected while the phrases were being voiced
  const fresh = made.length ? await read() : null
  if (fresh) await writePlay(id, place, { ...fresh, audio: { ...fresh.audio, ...Object.fromEntries(made) } })
  return { done: made.length, left: waiting.length - made.length }
}
