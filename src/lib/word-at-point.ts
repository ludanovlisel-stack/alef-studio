import { OWN_HE_MAX, hasHebrew, plainHe, type WordDraft } from "@/lib/own-words"

// Hebrew letters with their signs, maqaf, and the marks inside a word (צ'יפס, ארה"ב)
const HE = /[\u0591-\u05C7\u05D0-\u05F4\uFB1D-\uFB4F'"]/

const trimWord = (s: string) => s.replace(/^['"״׳\u05BE]+|["״\u05BE]+$/g, "")
const cyrillic = (s: string) => /[а-яё]/i.test(s)
const text = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim()

function caretAt(x: number, y: number): { node: Node; offset: number } | null {
  const d = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null
    caretRangeFromPoint?: (x: number, y: number) => Range | null
  }
  const pos = d.caretPositionFromPoint?.(x, y)
  if (pos) return { node: pos.offsetNode, offset: pos.offset }
  const range = d.caretRangeFromPoint?.(x, y)
  return range ? { node: range.startContainer, offset: range.startOffset } : null
}

/** The Hebrew word under the finger or the mouse. A tap beside the text finds nothing */
function wordAt(x: number, y: number): string | null {
  const caret = caretAt(x, y)
  if (!caret || caret.node.nodeType !== Node.TEXT_NODE) return null
  const s = caret.node.textContent ?? ""
  let from = caret.offset
  let to = caret.offset
  while (from > 0 && HE.test(s[from - 1])) from--
  while (to < s.length && HE.test(s[to])) to++
  if (from === to) return null
  const range = document.createRange()
  range.setStart(caret.node, from)
  range.setEnd(caret.node, to)
  const near = [...range.getClientRects()].some((r) => x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 6)
  const word = trimWord(s.slice(from, to))
  return near && hasHebrew(word) ? word : null
}

/**
 * What a tap on the lesson text says about a word: the word itself and, when the lesson gives them next to it,
 * its translation or the sentence it stands in. A phrase selected with the mouse counts as one card.
 */
export function wordFromTap(target: Element, x: number, y: number): WordDraft | null {
  if (target.closest("a,button,input,textarea,select,label,audio,video")) return null
  const selected = window.getSelection()
  const phrase = selected && !selected.isCollapsed ? selected.toString().replace(/\s+/g, " ").trim() : ""
  // A selection without Hebrew is the student copying a text: leave them to it
  if (phrase && (!hasHebrew(phrase) || cyrillic(phrase) || phrase.length > OWN_HE_MAX)) return null
  const he = phrase || wordAt(x, y)
  if (!he) return null
  const same = (s: string) => plainHe(s) === plainHe(he)

  const example = target.closest<HTMLElement>("[data-example-he]")
  if (example) {
    const exampleHe = example.dataset.exampleHe ?? ""
    const exampleRu = example.dataset.exampleRu ?? ""
    return same(exampleHe) ? { he, ru: exampleRu } : { he, ru: "", exampleHe, exampleRu }
  }

  const cell = target.closest("td")
  const row = cell?.closest("tr")
  if (cell && row) {
    // «слово — перевод» inside one cell
    const [heLine, ruLine] = [...cell.querySelectorAll(":scope > span.block")]
    if (heLine && ruLine) return same(text(heLine)) ? { he, ru: text(ruLine) } : { he, ru: "", exampleHe: text(heLine), exampleRu: text(ruLine) }
    if (same(text(cell))) {
      const cells = [...row.children]
      const heads = [...(cell.closest("table")?.querySelectorAll("th") ?? [])].map(text)
      const named = heads.findIndex((h) => /перевод|значение|по-русски/i.test(h))
      const russian = cells.filter((c) => c !== cell && cyrillic(text(c)) && !hasHebrew(text(c)))
      // Two Russian columns are the reading and the translation: without a heading there is no telling them apart
      const ru = named >= 0 && cells[named] !== cell ? text(cells[named]) : russian.length === 1 && !/чита|произнош|транскр/i.test(heads[cells.indexOf(russian[0])] ?? "") ? text(russian[0]) : ""
      return { he, ru: hasHebrew(ru) ? "" : ru }
    }
  }
  return { he, ru: "" }
}
