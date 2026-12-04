// Open syllables (consonant + vowel) for children of 8–10 who start reading with nikud.
// Five vowels: kamatz «а», segol «е», hirik with yod «и», holam male «о», shuruk «у».

export interface KidsSyllable {
  he: string
  ru: string
  letter: string
  vowel: "a" | "e" | "i" | "o" | "u"
}

const KAMATZ = "ָ"
const SEGOL = "ֶ"
const HIRIK = "ִ"
const DAGESH = "ּ"
const SHIN_DOT = "ׁ"
const HOLAM_MALE = "וֹ" // וֹ
const SHURUK = "וּ" // וּ
const YOD = "י"

/** How each letter is written and read at the start of a syllable */
const CONSONANTS: Record<string, { base: string; ru: string }> = {
  "א": { base: "א", ru: "" },
  "ב": { base: "ב" + DAGESH, ru: "б" }, // a word-initial bet takes the dagesh: «б»
  "ג": { base: "ג" + DAGESH, ru: "г" },
  "ד": { base: "ד" + DAGESH, ru: "д" },
  "ה": { base: "ה", ru: "х" },
  "ו": { base: "ו", ru: "в" },
  "ז": { base: "ז", ru: "з" },
  "ח": { base: "ח", ru: "х" },
  "ט": { base: "ט", ru: "т" },
  "י": { base: "י", ru: "й" },
  "כ": { base: "כ" + DAGESH, ru: "к" },
  "ל": { base: "ל", ru: "л" },
  "מ": { base: "מ", ru: "м" },
  "נ": { base: "נ", ru: "н" },
  "ס": { base: "ס", ru: "с" },
  "ע": { base: "ע", ru: "" },
  "פ": { base: "פ" + DAGESH, ru: "п" },
  "צ": { base: "צ", ru: "ц" },
  "ק": { base: "ק", ru: "к" },
  "ר": { base: "ר", ru: "р" },
  "ש": { base: "ש" + SHIN_DOT, ru: "ш" },
  "ת": { base: "ת" + DAGESH, ru: "т" },
}

const VOWELS: Array<{ vowel: KidsSyllable["vowel"]; mark: string; ru: string; alone: string }> = [
  { vowel: "a", mark: KAMATZ, ru: "а", alone: "а" },
  { vowel: "e", mark: SEGOL, ru: "е", alone: "э" },
  { vowel: "i", mark: HIRIK + YOD, ru: "и", alone: "и" },
  { vowel: "o", mark: HOLAM_MALE, ru: "о", alone: "о" },
  { vowel: "u", mark: SHURUK, ru: "у", alone: "у" },
]

/** Yod and vav read differently with some vowels, so their syllables are listed by hand */
const SPECIAL: Record<string, KidsSyllable[]> = {
  "י": [
    { he: "י" + KAMATZ, ru: "я", letter: "י", vowel: "a" },
    { he: "י" + SEGOL, ru: "е", letter: "י", vowel: "e" },
    { he: "י" + HOLAM_MALE, ru: "йо", letter: "י", vowel: "o" },
    { he: "י" + SHURUK, ru: "ю", letter: "י", vowel: "u" },
  ],
  // וֹ and וּ on their own are the vowels «о» and «у», so vav keeps only three clear syllables
  "ו": [
    { he: "ו" + KAMATZ, ru: "ва", letter: "ו", vowel: "a" },
    { he: "ו" + SEGOL, ru: "ве", letter: "ו", vowel: "e" },
    { he: "ו" + HIRIK + YOD, ru: "ви", letter: "ו", vowel: "i" },
  ],
}

export function syllablesFor(letter: string): KidsSyllable[] {
  if (SPECIAL[letter]) return SPECIAL[letter]
  const c = CONSONANTS[letter]
  if (!c) return []
  return VOWELS.map((v) => ({ he: c.base + v.mark, ru: c.ru ? c.ru + v.ru : v.alone, letter, vowel: v.vowel }))
}
