export type ExerciseType =
  | "SINGLE_CHOICE"
  | "MULTIPLE_CHOICE"
  | "FILL_BLANK"
  | "MATCHING"
  | "DRAG_ORDER"
  | "TRANSLATE"
  | "ERROR_CORRECTION"
  | "VERB_FORM"
  | "LETTER_EXERCISE"
  | "VOWEL_EXERCISE"
  | "DIALOGUE"
  | "WRITTEN"
  | "SENTENCE_BUILD"
  | "LISTENING"
  /** Say a phrase aloud; checked by speech recognition. Built only for practice, not stored in the DB */
  | "SPEAK"

// ── Content schemas per type ──────────────────────────────────────────────────

export interface SingleChoiceContent {
  question: string
  questionHe?: string
  options: string[]
}

export interface MultipleChoiceContent {
  question: string
  questionHe?: string
  options: string[]
}

export interface FillBlankContent {
  // text with ___ for each blank, e.g. "אני ___ לבית הספר"
  text: string
  textRu?: string
}

export interface MatchingContent {
  pairs: Array<{ left: string; right: string }>
}

export interface DragOrderContent {
  words: string[]
  instruction?: string
  instructionHe?: string
}

export interface TranslateContent {
  source: string
  sourceLang: "ru" | "he"
  targetLang: "ru" | "he"
  hint?: string
}

export interface ErrorCorrectionContent {
  text: string
  hint?: string
}

export interface VerbFormContent {
  verb: string
  instruction: string
  person?: string
  tense?: string
}

export interface LetterExerciseContent {
  letters: string[]
  instruction: string
  mode: "identify" | "write" | "order"
}

export interface VowelExerciseContent {
  word: string
  wordWithoutVowels: string
  instruction: string
  /** When set, the student picks the correctly pointed spelling instead of typing it */
  options?: string[]
}

export interface DialogueContent {
  lines: Array<{
    speaker: string
    text: string
    isBlank: boolean
    blankIndex?: number
    /** For a blank line: what the student should say, in Russian */
    hint?: string
  }>
  context?: string
  /** The student says their lines aloud (checked by speech recognition); the other speaker is voiced */
  spoken?: boolean
}

export interface WrittenContent {
  prompt: string
  promptHe?: string
  minWords?: number
  hints?: string[]
}

export interface SentenceBuildContent {
  words: string[]
  instruction?: string
  instructionHe?: string
}

export interface ListeningContent {
  audioUrl?: string
  transcript?: string
  question: string
  options?: string[]
}

export interface SpeakContent {
  /** The phrase to say, with vowel points */
  phrase: string
  ru?: string
}

// ── Answer schemas per type ───────────────────────────────────────────────────

export interface SingleChoiceAnswer { answer: string }
export interface MultipleChoiceAnswer { answers: string[] }
export interface FillBlankAnswer { answers: string[] }
export interface MatchingAnswer { pairs: Array<{ left: string; right: string }> }
export interface DragOrderAnswer { order: string[] }
export interface TranslateAnswer { answer: string; alternatives?: string[] }
export interface ErrorCorrectionAnswer { correction: string; alternatives?: string[] }
export interface VerbFormAnswer { form: string; alternatives?: string[] }
export interface LetterExerciseAnswer { answer: string }
export interface VowelExerciseAnswer { answer: string }
export interface DialogueAnswer { answers: string[] }
export interface WrittenAnswer { sampleAnswer: string }
export interface SentenceBuildAnswer { sentence: string; alternatives?: string[] }
export interface ListeningAnswer { answer: string }
export interface SpeakAnswer { phrase: string }

// ── Union types ───────────────────────────────────────────────────────────────

export type ExerciseContent =
  | SingleChoiceContent
  | MultipleChoiceContent
  | FillBlankContent
  | MatchingContent
  | DragOrderContent
  | TranslateContent
  | ErrorCorrectionContent
  | VerbFormContent
  | LetterExerciseContent
  | VowelExerciseContent
  | DialogueContent
  | WrittenContent
  | SentenceBuildContent
  | ListeningContent
  | SpeakContent

export type ExerciseCorrectAnswer =
  | SingleChoiceAnswer
  | MultipleChoiceAnswer
  | FillBlankAnswer
  | MatchingAnswer
  | DragOrderAnswer
  | TranslateAnswer
  | ErrorCorrectionAnswer
  | VerbFormAnswer
  | LetterExerciseAnswer
  | VowelExerciseAnswer
  | DialogueAnswer
  | WrittenAnswer
  | SentenceBuildAnswer
  | ListeningAnswer
  | SpeakAnswer

export interface ExerciseData {
  id: string
  lessonId?: string | null
  type: ExerciseType
  level: string
  titleRu?: string | null
  instructions?: string | null
  content: ExerciseContent
  correctAnswer: ExerciseCorrectAnswer
  hints?: string[] | null
  explanation?: string | null
  durationSeconds?: number | null
  sortOrder: number
  practiceSection?: string | null
  /** The student's counted (first) answer in this lesson attempt: shown again after a reload */
  previous?: { answer: unknown; isCorrect: boolean; score: number; pending?: boolean }
}

export interface ExerciseResult {
  isCorrect: boolean
  score: number
  userAnswer: unknown
  explanation?: string | null
}

export const EXERCISE_TYPE_LABELS: Record<ExerciseType, string> = {
  SINGLE_CHOICE: "Один правильный ответ",
  MULTIPLE_CHOICE: "Несколько правильных ответов",
  FILL_BLANK: "Заполни пропуск",
  MATCHING: "Соответствие",
  DRAG_ORDER: "Расставь по порядку",
  TRANSLATE: "Перевод",
  ERROR_CORRECTION: "Найди ошибку",
  VERB_FORM: "Форма глагола",
  LETTER_EXERCISE: "Работа с буквами",
  VOWEL_EXERCISE: "Огласовки (никуд)",
  DIALOGUE: "Диалог",
  WRITTEN: "Письменный ответ",
  SENTENCE_BUILD: "Составь предложение",
  LISTENING: "Аудирование",
  SPEAK: "Произношение",
}
