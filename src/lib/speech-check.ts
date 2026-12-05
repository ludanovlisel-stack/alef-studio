// Spoken practice: what a student said, as recognised text, compared word by word with the phrase they read.
// Recognisers write Hebrew without vowel points and often in full spelling (כולם for כֻּלָּם), so words are
// compared by their consonant skeleton: no points, no ו/י, final letters as ordinary ones.
/** Hebrew letters only, word by word: no points, punctuation, Latin or digits; a maqaf splits words */
function plain(s: string) {
  return s
    .normalize("NFKD") // also splits presentation forms like שׁ (U+FB2A) into a letter and its point
    .replace(/[֑-ׇ]/g, (c) => (c === "־" ? " " : ""))
    .replace(/[^א-ת\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

const FINALS: Record<string, string> = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" }

function skeleton(word: string) {
  return plain(word).replace(/\s+/g, "").replace(/[ךםןףץ]/g, (c) => FINALS[c]).replace(/[וי]/g, "")
}

function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return row[b.length]
}

/** The same word, allowing one slip in a long word (a missed letter of the recogniser) */
function sameWord(a: string, b: string) {
  if (!a || !b) return false
  if (a === b) return true
  return Math.min(a.length, b.length) >= 4 && distance(a, b) <= 1
}

export interface SpokenWord {
  /** The word as shown, with its vowel points */
  text: string
  /** Heard; null for a token that is not a word (a dash) */
  ok: boolean | null
}

/** Which words of the phrase were heard, in order (longest common subsequence), and the share heard, 0–100 */
export function compareSpoken(phrase: string, heard: string) {
  const shown = phrase.trim().split(/\s+/).filter(Boolean)
  const target = shown.map(skeleton)
  const said = plain(heard).split(" ").map(skeleton).filter(Boolean)

  const n = target.length
  const m = said.length
  const lcs = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = target[i] && sameWord(target[i], said[j]) ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1])
    }
  }
  const ok = new Array<boolean>(n).fill(false)
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (target[i] && sameWord(target[i], said[j]) && lcs[i][j] === lcs[i + 1][j + 1] + 1) { ok[i] = true; i++; j++ }
    else if (lcs[i + 1][j] >= lcs[i][j + 1]) i++
    else j++
  }

  const words: SpokenWord[] = shown.map((text, i) => ({ text, ok: target[i] ? ok[i] : null }))
  const counted = words.filter((w) => w.ok !== null)
  const right = counted.filter((w) => w.ok).length
  const score = counted.length ? Math.round((right / counted.length) * 100) : 0
  return { words, right, total: counted.length, score }
}

/** Counted as said correctly from 80% of the words */
export const SPOKEN_PASS = 80
