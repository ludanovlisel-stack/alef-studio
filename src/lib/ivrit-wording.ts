// "ивритский" is not a Russian word: the alphabet is "еврейский", everything else is "на иврите".
// Applied to every AI answer before it is parsed and saved.
const RULES: Array<[RegExp, string]> = [
  [/ивритское слово\/фраза/g, "слово или фраза на иврите"],
  [/по-ивритски/g, "на иврите"],
  [/ивритск(ий|ого|ому|им|ом) алфавит/g, "еврейск$1 алфавит"],
  [/ивритской грамматике/g, "грамматике иврита"],
  [/ивритских словах/g, "словах на иврите"],
  [/ивритских блоков/g, "блоков на иврите"],
  [/ивритское написание/g, "написание на иврите"],
  [/ивритское название/g, "название на иврите"],
  [/ивритского слова/g, "слова на иврите"],
  [/ивритское слово/g, "слово на иврите"],
  [/ивритский вариант/g, "вариант на иврите"],
  [/ивритскую форму слова/g, "форму слова на иврите"],
]
export function fixIvrit(text: string): string {
  let out = text
  for (const [re, to] of RULES) {
    out = out.replace(re, to)
    // Same phrase at the start of a sentence
    const cap = new RegExp(re.source.replace(/^и/, "И").replace(/^п/, "П"), "g")
    out = out.replace(cap, to.charAt(0).toUpperCase() + to.slice(1))
  }
  return out
}
