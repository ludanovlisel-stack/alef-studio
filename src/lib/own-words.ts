// Words a student saves from a lesson into the cards. Such a card has no lesson; it carries the tag «own»
// and belongs to the student whose FlashcardProgress row points at it.

export const OWN_TAG = "own"
export const lessonTag = (lessonId: string) => `lesson:${lessonId}`

export const OWN_HE_MAX = 80
export const OWN_RU_MAX = 160

export const hasHebrew = (s: string) => /[א-ת]/.test(s)

/** The word without vowel signs, spaces around it and punctuation at its ends: «שָׁלוֹם!» and «שלום» are one word */
export function plainHe(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]/g, "")
    .replace(/^[^א-ת]+|[^א-ת'׳]+$/g, "")
    .replace(/\s+/g, " ")
}

export interface WordDraft {
  he: string
  ru: string
  exampleHe?: string
  exampleRu?: string
}

export interface OwnWord {
  id: string
  he: string
  ru: string
}
