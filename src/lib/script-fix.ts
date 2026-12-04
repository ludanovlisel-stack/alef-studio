// The model sometimes types a letter of the wrong alphabet into a word: a Russian «л» inside שָׁלוֹם,
// a Latin «h» or «ó» inside a Russian reading «hа-ке́лев». Such letters look alike, so nobody notices them,
// but they break search, checking answers and fonts. Words are mended only when every stray letter
// has an unambiguous twin; anything else is left for the proofreading pass.

const LAT_TO_CYR: Record<string, string> = {
  a: "а", e: "е", o: "о", c: "с", p: "р", x: "х", y: "у", k: "к", h: "х", d: "д", t: "т", m: "м",
  // by sound, for readings like «harофе»
  r: "р", n: "н", l: "л", s: "с", i: "и", u: "у", b: "б", v: "в", f: "ф", g: "г", z: "з",
  A: "А", E: "Е", O: "О", H: "Х", K: "К", M: "М", T: "Т", C: "С", P: "Р", X: "Х", B: "В",
  "ó": "о́", "á": "а́", "é": "е́", "í": "и́", "ú": "у́", "ý": "у́",
}
// Only letters with a single Hebrew counterpart (т could be ת or ט, с — ס or ש, к — כ or ק)
const CYR_TO_HEB: Record<string, string> = { д: "ד", л: "ל", ш: "ש", м: "מ", н: "נ", р: "ר", б: "ב", г: "ג", з: "ז" }
const FINAL: Record<string, string> = { "מ": "ם", "נ": "ן" }

const HEB = /[א-ת]/
const CYR = /[Ѐ-ӿ]/
const LAT = /[A-Za-zÀ-ɏ]/

function mendWord(word: string): string {
  const chars = [...word]
  const heb = chars.some((c) => HEB.test(c))
  const cyr = chars.some((c) => CYR.test(c))
  const lat = chars.some((c) => LAT.test(c))
  if (cyr && lat && !heb) {
    if (!chars.every((c) => !LAT.test(c) || LAT_TO_CYR[c])) return word
    return chars.map((c) => LAT_TO_CYR[c] ?? c).join("").replace(/є/g, "е")
  }
  if (heb && cyr && !lat) {
    if (!chars.every((c) => !CYR.test(c) || CYR_TO_HEB[c])) return word
    return chars.map((c, i) => {
      const h = CYR_TO_HEB[c]
      if (!h) return c
      const isLast = !chars.slice(i + 1).some((x) => HEB.test(x) || CYR.test(x))
      return isLast ? FINAL[h] ?? h : h
    }).join("")
  }
  if (cyr && word.includes("є")) return word.replace(/є/g, "е")
  return word
}

/** Mends mixed-alphabet words in a text; words joined by a hyphen («ha-дира») count as one */
export function fixScripts(text: string): string {
  return text.replace(/[\p{L}\p{M}]+(?:-[\p{L}\p{M}]+)*/gu, mendWord)
}

/** Applies a string fix to every string inside a JSON value */
export function mapStrings<T>(value: T, fn: (s: string) => string): T {
  if (typeof value === "string") return fn(value) as T
  if (Array.isArray(value)) return value.map((v) => mapStrings(v, fn)) as T
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mapStrings(v, fn)])) as T
  }
  return value
}
