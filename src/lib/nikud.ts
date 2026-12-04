// A Hebrew vowel/cantillation mark with no letter before it has nothing to sit on and renders
// as an empty gap. Show it on a silent alef, as Hebrew vowel charts do: "אַ" reads just "а".
const ORPHAN_MARK = /(?<![א-תיִ-ﭏ֑-ׇ])([֑-ׇֽֿׁׂׅׄ])/g

export const NIKUD_CARRIER = "א"

export function withNikudCarrier(text: string): string {
  return text.replace(/◌(?=[֑-ׇֽֿׁׂׅׄ])/g, "").replace(ORPHAN_MARK, `${NIKUD_CARRIER}$1`)
}
