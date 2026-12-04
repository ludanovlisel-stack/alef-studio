// Alphabet games for young children: each letter has its name, its sound and a picture word
// that starts with it. The table is hand-checked, so it lives in code rather than in the AI.
import { shuffle } from "@/lib/shuffle"
import { withDistractors as wordChoices, type KidsGame, type KidsStep, type KidsWord } from "@/lib/kids"
import { syllablesFor, type KidsSyllable } from "@/lib/kids-syllables"

export interface KidsLetter {
  letter: string
  name: string // Russian name, as children say it
  nameHe: string // spoken by the Hebrew voice
  sound: string
  word: { he: string; translit: string; ru: string; emoji: string }
}

export const KIDS_LETTERS: KidsLetter[] = [
  { letter: "א", name: "алеф", nameHe: "אָלֶף", sound: "без звука, держит гласную", word: { he: "אַרְיֵה", translit: "арье́", ru: "лев", emoji: "🦁" } },
  { letter: "ב", name: "бет", nameHe: "בֵּית", sound: "б (с точкой) или в", word: { he: "בַּיִת", translit: "ба́йит", ru: "дом", emoji: "🏠" } },
  { letter: "ג", name: "гимель", nameHe: "גִּימֶל", sound: "г", word: { he: "גְּלִידָה", translit: "глида́", ru: "мороженое", emoji: "🍦" } },
  { letter: "ד", name: "далет", nameHe: "דָּלֶת", sound: "д", word: { he: "דָּג", translit: "даг", ru: "рыба", emoji: "🐟" } },
  { letter: "ה", name: "хэй", nameHe: "הֵא", sound: "лёгкое х", word: { he: "הַר", translit: "хар", ru: "гора", emoji: "⛰️" } },
  { letter: "ו", name: "вав", nameHe: "וָו", sound: "в (или о, у)", word: { he: "וֶרֶד", translit: "ве́ред", ru: "роза", emoji: "🌹" } },
  { letter: "ז", name: "заин", nameHe: "זַיִן", sound: "з", word: { he: "זֶבְּרָה", translit: "зе́бра", ru: "зебра", emoji: "🦓" } },
  { letter: "ח", name: "хет", nameHe: "חֵית", sound: "х", word: { he: "חָתוּל", translit: "хату́ль", ru: "кошка", emoji: "🐱" } },
  { letter: "ט", name: "тет", nameHe: "טֵית", sound: "т", word: { he: "טֶלֶפוֹן", translit: "те́лефон", ru: "телефон", emoji: "📱" } },
  { letter: "י", name: "йуд", nameHe: "יוֹד", sound: "й (или и)", word: { he: "יָד", translit: "яд", ru: "рука", emoji: "✋" } },
  { letter: "כ", name: "каф", nameHe: "כַּף", sound: "к (с точкой) или х", word: { he: "כֶּלֶב", translit: "ке́лев", ru: "собака", emoji: "🐶" } },
  { letter: "ל", name: "ламед", nameHe: "לָמֶד", sound: "л", word: { he: "לִימוֹן", translit: "лимо́н", ru: "лимон", emoji: "🍋" } },
  { letter: "מ", name: "мем", nameHe: "מֵם", sound: "м", word: { he: "מַיִם", translit: "ма́йим", ru: "вода", emoji: "💧" } },
  { letter: "נ", name: "нун", nameHe: "נוּן", sound: "н", word: { he: "נָחָשׁ", translit: "наха́ш", ru: "змея", emoji: "🐍" } },
  { letter: "ס", name: "самех", nameHe: "סָמֶךְ", sound: "с", word: { he: "סוּס", translit: "сус", ru: "лошадь", emoji: "🐴" } },
  { letter: "ע", name: "аин", nameHe: "עַיִן", sound: "без звука, держит гласную", word: { he: "עֵץ", translit: "эц", ru: "дерево", emoji: "🌳" } },
  { letter: "פ", name: "пэй", nameHe: "פֵּא", sound: "п (с точкой) или ф", word: { he: "פִּיל", translit: "пиль", ru: "слон", emoji: "🐘" } },
  { letter: "צ", name: "цади", nameHe: "צָדִי", sound: "ц", word: { he: "צָב", translit: "цав", ru: "черепаха", emoji: "🐢" } },
  { letter: "ק", name: "куф", nameHe: "קוֹף", sound: "к", word: { he: "קוֹף", translit: "коф", ru: "обезьяна", emoji: "🐒" } },
  { letter: "ר", name: "рейш", nameHe: "רֵישׁ", sound: "р", word: { he: "רַכֶּבֶת", translit: "раке́вет", ru: "поезд", emoji: "🚆" } },
  { letter: "ש", name: "шин", nameHe: "שִׁין", sound: "ш (точка справа) или с", word: { he: "שֶׁמֶשׁ", translit: "ше́меш", ru: "солнце", emoji: "☀️" } },
  { letter: "ת", name: "тав", nameHe: "תָּו", sound: "т", word: { he: "תַּפּוּחַ", translit: "тапу́ах", ru: "яблоко", emoji: "🍎" } },
]

const BY_LETTER = new Map(KIDS_LETTERS.map((l) => [l.letter, l]))
const ORDER = KIDS_LETTERS.map((l) => l.letter)

/** Known alphabet letters of a lesson, in alphabet order */
export function lessonLetters(raw: readonly string[]): KidsLetter[] {
  return ORDER.filter((ch) => raw.includes(ch)).map((ch) => BY_LETTER.get(ch)!)
}

export type KidsLetterStep =
  | { kind: "meet-letter"; letter: KidsLetter; index: number; total: number }
  | { kind: "find-letter"; letter: KidsLetter; options: KidsLetter[] }
  | { kind: "name-letter"; letter: KidsLetter; options: KidsLetter[] }
  | { kind: "first-letter"; letter: KidsLetter; options: KidsLetter[] }
  | { kind: "letter-pairs"; letters: KidsLetter[] }
  | { kind: "letter-balloons"; letter: KidsLetter; options: KidsLetter[] }
  /** Draw the letter with a finger over its outline; not graded */
  | { kind: "trace"; letter: KidsLetter }
  /** Does this picture word start with this letter? */
  | { kind: "letter-true-false"; letter: KidsLetter; shown: KidsLetter }
  /** Older children: the letter with each vowel, tap to hear */
  | { kind: "syllables-meet"; letter: KidsLetter; syllables: KidsSyllable[] }
  /** Older children: see a syllable, choose how it is read */
  | { kind: "read-syllable"; syllable: KidsSyllable; options: KidsSyllable[] }
  /** Older children: hear a syllable, find it written */
  | { kind: "hear-syllable"; syllable: KidsSyllable; options: KidsSyllable[] }

/**
 * Wrong answers come from the same lesson first (letters the child has just met),
 * then from the letters right before it in the alphabet (already learned).
 */
function withDistractors(target: KidsLetter, lesson: KidsLetter[], n: number): KidsLetter[] {
  const own = lesson.filter((l) => l.letter !== target.letter)
  const firstIdx = ORDER.indexOf(lesson[0].letter)
  const before = ORDER.slice(0, firstIdx).reverse().map((ch) => BY_LETTER.get(ch)!)
  const after = ORDER.slice(firstIdx + lesson.length).map((ch) => BY_LETTER.get(ch)!)
  const pool = [...shuffle(own), ...before, ...after].slice(0, n)
  return shuffle([target, ...pool])
}

function letterTrueFalse(l: KidsLetter, lesson: KidsLetter[]): KidsLetterStep {
  const other = shuffle(withDistractors(l, lesson, 2).filter((x) => x.letter !== l.letter))[0]
  return { kind: "letter-true-false", letter: l, shown: Math.random() < 0.5 || !other ? l : other }
}

/** One part: meet the letters, draw them, find and name them, link them to pictures */
function learnLetters(part: KidsLetter[], lesson: KidsLetter[], offset: number): Array<KidsLetterStep | KidsStep> {
  const steps: Array<KidsLetterStep | KidsStep> = []
  part.forEach((letter, i) => {
    steps.push({ kind: "meet-letter", letter, index: offset + i, total: lesson.length })
    steps.push({ kind: "trace", letter })
  })
  const twice = shuffle([...part, ...part])
  for (const l of twice.slice(0, 4)) steps.push({ kind: "find-letter", letter: l, options: withDistractors(l, lesson, 2) })
  for (const l of shuffle(part)) steps.push({ kind: "name-letter", letter: l, options: withDistractors(l, lesson, 2) })
  for (const l of shuffle(part)) steps.push({ kind: "first-letter", letter: l, options: withDistractors(l, lesson, 2) })
  for (const l of shuffle(part)) steps.push(letterTrueFalse(l, lesson))
  for (const l of shuffle(part)) steps.push({ kind: "say", word: l.word })
  return steps
}

/** The last part: all letters of the lesson mixed, with pairs, balloons and one more drawing */
function reviewLetters(lesson: KidsLetter[]): Array<KidsLetterStep | KidsStep> {
  const steps: Array<KidsLetterStep | KidsStep> = []
  const twice = shuffle([...lesson, ...lesson])
  for (const l of twice.slice(0, 5)) steps.push({ kind: "find-letter", letter: l, options: withDistractors(l, lesson, 2) })
  for (const l of shuffle(lesson)) steps.push({ kind: "name-letter", letter: l, options: withDistractors(l, lesson, 2) })
  if (lesson.length >= 3) steps.push({ kind: "letter-pairs", letters: shuffle(lesson).slice(0, 4) })
  for (const l of twice.slice(0, 4)) steps.push({ kind: "first-letter", letter: l, options: withDistractors(l, lesson, 2) })
  for (const l of shuffle(lesson).slice(0, 3)) steps.push(letterTrueFalse(l, lesson))
  for (const l of twice.slice(0, 4)) steps.push({ kind: "letter-balloons", letter: l, options: withDistractors(l, lesson, 3) })
  for (const l of shuffle(lesson).slice(0, 2)) steps.push({ kind: "trace", letter: l })
  return steps
}

/* ---------- Older children (8–10): reading syllables and words ---------- */

/**
 * The right syllable, one with the same letter and another vowel (teaches vowels) and one with
 * the same vowel and another letter (teaches letters). Readings never repeat, so ה/ח «ха» can't both appear.
 */
function syllableChoices(target: KidsSyllable, pool: KidsSyllable[]): KidsSyllable[] {
  const picked = [target]
  const free = (s: KidsSyllable) => !picked.some((p) => p.he === s.he || p.ru === s.ru)
  const sameLetter = shuffle(pool.filter((s) => s.letter === target.letter && free(s)))[0]
  if (sameLetter) picked.push(sameLetter)
  const sameVowel = shuffle(pool.filter((s) => s.vowel === target.vowel && s.letter !== target.letter && free(s)))[0]
  if (sameVowel) picked.push(sameVowel)
  for (const s of shuffle(pool)) if (picked.length < 3 && free(s)) picked.push(s)
  return shuffle(picked)
}

/** Picture words of the lesson letters, topped up from the whole alphabet so there are always choices */
function letterWords(lesson: KidsLetter[]): KidsWord[] {
  const own = lesson.map((l) => l.word)
  return own.length >= 3 ? own : [...own, ...KIDS_LETTERS.filter((l) => !lesson.includes(l)).map((l) => l.word)].slice(0, 4)
}

function learnLettersOlder(part: KidsLetter[], lesson: KidsLetter[], offset: number): Array<KidsLetterStep | KidsStep> {
  const pool = lesson.flatMap((l) => syllablesFor(l.letter))
  const own = part.flatMap((l) => syllablesFor(l.letter))
  const words = letterWords(lesson)
  const steps: Array<KidsLetterStep | KidsStep> = []
  part.forEach((letter, i) => {
    steps.push({ kind: "meet-letter", letter, index: offset + i, total: lesson.length })
    steps.push({ kind: "syllables-meet", letter, syllables: syllablesFor(letter.letter) })
    steps.push({ kind: "trace", letter })
  })
  for (const l of shuffle([...part, ...part]).slice(0, 2)) steps.push({ kind: "find-letter", letter: l, options: withDistractors(l, lesson, 2) })
  for (const s of shuffle(own).slice(0, 4)) steps.push({ kind: "read-syllable", syllable: s, options: syllableChoices(s, pool) })
  for (const s of shuffle(own).slice(0, 3)) steps.push({ kind: "hear-syllable", syllable: s, options: syllableChoices(s, pool) })
  for (const l of shuffle(part)) steps.push({ kind: "first-letter", letter: l, options: withDistractors(l, lesson, 2) })
  for (const l of shuffle(part)) steps.push({ kind: "read-word", word: l.word, options: wordChoices(l.word, words, 2) })
  for (const l of shuffle(part).slice(0, 1)) steps.push(letterTrueFalse(l, lesson))
  return steps
}

function reviewLettersOlder(lesson: KidsLetter[]): Array<KidsLetterStep | KidsStep> {
  const pool = lesson.flatMap((l) => syllablesFor(l.letter))
  const words = letterWords(lesson)
  const steps: Array<KidsLetterStep | KidsStep> = []
  for (const s of shuffle(pool).slice(0, 4)) steps.push({ kind: "hear-syllable", syllable: s, options: syllableChoices(s, pool) })
  for (const s of shuffle(pool).slice(0, 4)) steps.push({ kind: "read-syllable", syllable: s, options: syllableChoices(s, pool) })
  for (const l of shuffle([...lesson, ...lesson]).slice(0, 3)) steps.push({ kind: "find-letter", letter: l, options: withDistractors(l, lesson, 2) })
  for (const w of shuffle(words).slice(0, 4)) steps.push({ kind: "read-word", word: w, options: wordChoices(w, words, 2) })
  if (lesson.length >= 3) steps.push({ kind: "letter-pairs", letters: shuffle(lesson).slice(0, 4) })
  for (const l of shuffle([...lesson, ...lesson]).slice(0, 3)) steps.push({ kind: "letter-balloons", letter: l, options: withDistractors(l, lesson, 3) })
  for (const l of shuffle(lesson).slice(0, 1)) steps.push({ kind: "trace", letter: l })
  return steps
}

/**
 * About 50–60 screens in three parts with two breaks — a 45–60 minute lesson with the teacher.
 * Older children (8–10) also read syllables and whole words.
 */
export function buildKidsLetterGame(raw: readonly string[], older = false): KidsGame {
  const letters = lessonLetters(raw)
  if (!letters.length) return { parts: [], breaks: [] }
  const half = Math.ceil(letters.length / 2)
  const [a, b] = letters.length >= 2 ? [letters.slice(0, half), letters.slice(half)] : [letters, letters]
  const learn = older ? learnLettersOlder : learnLetters
  return {
    parts: [learn(a, letters, 0), learn(b, letters, half), older ? reviewLettersOlder(letters) : reviewLetters(letters)],
    breaks: [{ kind: "air-draw", letters: letters.map((l) => l.letter) }, { kind: "count", upTo: 5 }],
  }
}

/** The first letter with its vowel marks, and the rest of the word, so the first letter can be coloured */
export function splitFirstLetter(word: string): [string, string] {
  const m = word.match(/^[א-ת][֑-ׇ]*/)
  return m ? [m[0], word.slice(m[0].length)] : ["", word]
}

/** Starter alphabet lessons: four letters each, the last one with ש and ת */
export const STARTER_LETTER_GROUPS: string[][] = [
  ["א", "ב", "ג", "ד"], ["ה", "ו", "ז", "ח"], ["ט", "י", "כ", "ל"], ["מ", "נ", "ס", "ע"], ["פ", "צ", "ק", "ר"], ["ש", "ת"],
]
