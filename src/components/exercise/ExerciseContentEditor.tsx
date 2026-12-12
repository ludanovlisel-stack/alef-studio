"use client"

import { useState, useEffect } from "react"
import type { ExerciseType } from "@/types/exercise"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Plus, Trash2, GripVertical } from "lucide-react"

interface EditorOutput {
  content: unknown
  correctAnswer: unknown
}

interface Props {
  type: ExerciseType
  initialContent?: unknown
  initialAnswer?: unknown
  onChange: (output: EditorOutput) => void
}

export default function ExerciseContentEditor({ type, initialContent, initialAnswer, onChange }: Props) {
  switch (type) {
    case "SINGLE_CHOICE":
      return <SingleChoiceEditor initial={{ content: initialContent, answer: initialAnswer }} onChange={onChange} />
    case "MULTIPLE_CHOICE":
      return <MultipleChoiceEditor initial={{ content: initialContent, answer: initialAnswer }} onChange={onChange} />
    case "FILL_BLANK":
      return <FillBlankEditor initial={{ content: initialContent, answer: initialAnswer }} onChange={onChange} />
    case "MATCHING":
      return <MatchingEditor initial={{ content: initialContent, answer: initialAnswer }} onChange={onChange} />
    case "DRAG_ORDER":
      return <DragOrderEditor initial={{ content: initialContent, answer: initialAnswer }} onChange={onChange} />
    case "TRANSLATE":
      return <TranslateEditor initial={{ content: initialContent, answer: initialAnswer }} onChange={onChange} />
    case "ERROR_CORRECTION":
      return <ErrorCorrectionEditor initial={{ content: initialContent, answer: initialAnswer }} onChange={onChange} />
    case "VERB_FORM":
      return <VerbFormEditor initial={{ content: initialContent, answer: initialAnswer }} onChange={onChange} />
    case "LETTER_EXERCISE":
      return <LetterExerciseEditor initial={{ content: initialContent, answer: initialAnswer }} onChange={onChange} />
    case "VOWEL_EXERCISE":
      return <VowelExerciseEditor initial={{ content: initialContent, answer: initialAnswer }} onChange={onChange} />
    case "DIALOGUE":
      return <DialogueEditor initial={{ content: initialContent, answer: initialAnswer }} onChange={onChange} />
    case "WRITTEN":
      return <WrittenEditor initial={{ content: initialContent, answer: initialAnswer }} onChange={onChange} />
    case "SENTENCE_BUILD":
      return <SentenceBuildEditor initial={{ content: initialContent, answer: initialAnswer }} onChange={onChange} />
    case "LISTENING":
      return <ListeningEditor initial={{ content: initialContent, answer: initialAnswer }} onChange={onChange} />
    default:
      return <p className="text-muted-foreground text-small">Тип упражнения не поддерживается</p>
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-small">{label}</Label>
      {children}
    </div>
  )
}

function HintText({ children }: { children: string }) {
  return <p className="text-label text-muted-foreground mt-1">{children}</p>
}

// ── 1. Single Choice ──────────────────────────────────────────────────────────

function SingleChoiceEditor({ initial, onChange }: { initial: { content?: unknown; answer?: unknown }; onChange: (o: EditorOutput) => void }) {
  const ic = initial.content as { question?: string; questionHe?: string; options?: string[] } | undefined
  const ia = initial.answer as { answer?: string } | undefined

  const [question, setQuestion] = useState(ic?.question ?? "")
  const [questionHe, setQuestionHe] = useState(ic?.questionHe ?? "")
  const [options, setOptions] = useState<string[]>(ic?.options ?? ["", ""])
  const [correct, setCorrect] = useState(ia?.answer ?? "")

  useEffect(() => {
    const filled = options.filter(Boolean)
    if (!question || filled.length < 2 || !correct) return
    onChange({
      content: { question, questionHe: questionHe || undefined, options: filled },
      correctAnswer: { answer: correct },
    })
  }, [question, questionHe, options, correct])

  return (
    <div className="space-y-4">
      <FieldRow label="Вопрос (рус)">
        <Input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Выберите правильный перевод..." />
      </FieldRow>
      <FieldRow label="Вопрос на иврите (необязательно)">
        <Input value={questionHe} onChange={(e) => setQuestionHe(e.target.value)} dir="rtl" placeholder="בחר את התרגום הנכון..." className="text-right" />
      </FieldRow>
      <div className="space-y-1.5">
        <Label className="text-small">Варианты ответа</Label>
        {options.map((opt, i) => (
          <div key={i} className="flex gap-2 items-center">
            <input
              type="radio"
              name="correct"
              checked={correct === opt && Boolean(opt)}
              onChange={() => setCorrect(opt)}
              className="shrink-0"
              title="Правильный ответ"
            />
            <Input
              value={opt}
              onChange={(e) => {
                const next = [...options]
                next[i] = e.target.value
                setOptions(next)
                if (correct === opt) setCorrect(e.target.value)
              }}
              dir="rtl"
              className="text-right"
              placeholder={`Вариант ${i + 1}`}
            />
            {options.length > 2 && (
              <Button aria-label="Удалить вариант" size="icon" variant="ghost" className="shrink-0 h-8 w-8" onClick={() => setOptions(options.filter((_, j) => j !== i))}>
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        ))}
        <Button size="sm" variant="outline" onClick={() => setOptions([...options, ""])} className="mt-1">
          <Plus className="w-3.5 h-3.5 mr-1" /> Добавить вариант
        </Button>
        <HintText>Отметьте радиокнопкой правильный ответ</HintText>
      </div>
    </div>
  )
}

// ── 2. Multiple Choice ────────────────────────────────────────────────────────

function MultipleChoiceEditor({ initial, onChange }: { initial: { content?: unknown; answer?: unknown }; onChange: (o: EditorOutput) => void }) {
  const ic = initial.content as { question?: string; options?: string[] } | undefined
  const ia = initial.answer as { answers?: string[] } | undefined

  const [question, setQuestion] = useState(ic?.question ?? "")
  const [options, setOptions] = useState<string[]>(ic?.options ?? ["", ""])
  const [correct, setCorrect] = useState<Set<string>>(new Set(ia?.answers ?? []))

  useEffect(() => {
    const filled = options.filter(Boolean)
    if (!question || filled.length < 2 || correct.size === 0) return
    onChange({
      content: { question, options: filled },
      correctAnswer: { answers: [...correct] },
    })
  }, [question, options, correct])

  function toggle(opt: string) {
    const next = new Set(correct)
    if (next.has(opt)) next.delete(opt)
    else next.add(opt)
    setCorrect(next)
  }

  return (
    <div className="space-y-4">
      <FieldRow label="Вопрос">
        <Input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Отметьте все правильные варианты..." />
      </FieldRow>
      <div className="space-y-1.5">
        <Label className="text-small">Варианты ответа</Label>
        {options.map((opt, i) => (
          <div key={i} className="flex gap-2 items-center">
            <input
              type="checkbox"
              checked={Boolean(opt) && correct.has(opt)}
              onChange={() => opt && toggle(opt)}
              className="shrink-0"
              title="Правильный ответ"
            />
            <Input
              value={opt}
              onChange={(e) => {
                const next = [...options]
                const prev = next[i]
                next[i] = e.target.value
                setOptions(next)
                if (correct.has(prev)) {
                  const nc = new Set(correct)
                  nc.delete(prev)
                  nc.add(e.target.value)
                  setCorrect(nc)
                }
              }}
              dir="rtl"
              className="text-right"
              placeholder={`Вариант ${i + 1}`}
            />
            {options.length > 2 && (
              <Button aria-label="Удалить вариант" size="icon" variant="ghost" className="h-8 w-8" onClick={() => setOptions(options.filter((_, j) => j !== i))}>
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        ))}
        <Button size="sm" variant="outline" onClick={() => setOptions([...options, ""])}>
          <Plus className="w-3.5 h-3.5 mr-1" /> Добавить вариант
        </Button>
        <HintText>Отметьте флажком все правильные ответы</HintText>
      </div>
    </div>
  )
}

// ── 3. Fill Blank ─────────────────────────────────────────────────────────────

function FillBlankEditor({ initial, onChange }: { initial: { content?: unknown; answer?: unknown }; onChange: (o: EditorOutput) => void }) {
  const ic = initial.content as { text?: string; textRu?: string } | undefined
  const ia = initial.answer as { answers?: string[] } | undefined

  const [text, setText] = useState(ic?.text ?? "")
  const [textRu, setTextRu] = useState(ic?.textRu ?? "")
  const [answers, setAnswers] = useState<string[]>(ia?.answers ?? [])

  const blankCount = (text.match(/___/g) ?? []).length

  useEffect(() => {
    if (!text || blankCount === 0) return
    const ans = answers.slice(0, blankCount)
    while (ans.length < blankCount) ans.push("")
    if (ans.some((a) => !a)) return
    onChange({
      content: { text, textRu: textRu || undefined },
      correctAnswer: { answers: ans },
    })
  }, [text, textRu, answers])

  return (
    <div className="space-y-4">
      <FieldRow label="Предложение на иврите (используйте ___ для пропусков)">
        <Input
          value={text}
          onChange={(e) => { setText(e.target.value); setAnswers([]) }}
          dir="rtl"
          className="text-right"
          placeholder="אני ___ לבית הספר כל יום"
        />
        <HintText>{`Количество пропусков: ${blankCount}`}</HintText>
      </FieldRow>
      <FieldRow label="Перевод на русский (необязательно)">
        <Input value={textRu} onChange={(e) => setTextRu(e.target.value)} placeholder="Я ___ в школу каждый день" />
      </FieldRow>
      {blankCount > 0 && (
        <div className="space-y-2">
          <Label className="text-small">Правильные ответы</Label>
          {Array.from({ length: blankCount }).map((_, i) => (
            <div key={i} className="flex gap-2 items-center">
              <span className="text-label text-muted-foreground w-20 shrink-0">Пропуск {i + 1}:</span>
              <Input
                value={answers[i] ?? ""}
                onChange={(e) => {
                  const next = [...answers]
                  next[i] = e.target.value
                  setAnswers(next)
                }}
                dir="rtl"
                className="text-right"
                placeholder="Правильное слово"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── 4. Matching ───────────────────────────────────────────────────────────────

function MatchingEditor({ initial, onChange }: { initial: { content?: unknown; answer?: unknown }; onChange: (o: EditorOutput) => void }) {
  const ic = initial.content as { pairs?: { left: string; right: string }[] } | undefined
  const [pairs, setPairs] = useState<{ left: string; right: string }[]>(ic?.pairs ?? [{ left: "", right: "" }, { left: "", right: "" }])

  useEffect(() => {
    const filled = pairs.filter((p) => p.left && p.right)
    if (filled.length < 2) return
    onChange({ content: { pairs: filled }, correctAnswer: { pairs: filled } })
  }, [pairs])

  return (
    <div className="space-y-3">
      <Label className="text-small">Пары для сопоставления</Label>
      {pairs.map((p, i) => (
        <div key={i} className="flex gap-2 items-center">
          <Input value={p.left} onChange={(e) => { const n = [...pairs]; n[i] = { ...n[i], left: e.target.value }; setPairs(n) }} placeholder="Слово (рус)" className="flex-1" />
          <span className="text-muted-foreground">↔</span>
          <Input value={p.right} onChange={(e) => { const n = [...pairs]; n[i] = { ...n[i], right: e.target.value }; setPairs(n) }} dir="rtl" className="flex-1 text-right" placeholder="מילה (עברית)" />
          {pairs.length > 2 && (
            <Button aria-label="Удалить пару" size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => setPairs(pairs.filter((_, j) => j !== i))}>
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      ))}
      <Button size="sm" variant="outline" onClick={() => setPairs([...pairs, { left: "", right: "" }])}>
        <Plus className="w-3.5 h-3.5 mr-1" /> Добавить пару
      </Button>
    </div>
  )
}

// ── 5. Drag Order ─────────────────────────────────────────────────────────────

function DragOrderEditor({ initial, onChange }: { initial: { content?: unknown; answer?: unknown }; onChange: (o: EditorOutput) => void }) {
  const ic = initial.content as { words?: string[]; instruction?: string } | undefined
  const [words, setWords] = useState<string[]>(ic?.words ?? [""])
  const [instruction, setInstruction] = useState(ic?.instruction ?? "")

  useEffect(() => {
    const filled = words.filter(Boolean)
    if (filled.length < 2) return
    onChange({ content: { words: filled, instruction: instruction || undefined }, correctAnswer: { order: filled } })
  }, [words, instruction])

  return (
    <div className="space-y-4">
      <FieldRow label="Инструкция (необязательно)">
        <Input value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="Расставьте слова в правильном порядке" />
      </FieldRow>
      <div className="space-y-1.5">
        <Label className="text-small">Слова (в правильном порядке)</Label>
        {words.map((w, i) => (
          <div key={i} className="flex gap-2 items-center">
            <GripVertical className="w-4 h-4 text-muted-foreground shrink-0" />
            <Input
              value={w}
              onChange={(e) => { const n = [...words]; n[i] = e.target.value; setWords(n) }}
              dir="rtl"
              className="text-right"
              placeholder={`Слово ${i + 1}`}
            />
            {words.length > 2 && (
              <Button aria-label="Удалить слово" size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => setWords(words.filter((_, j) => j !== i))}>
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        ))}
        <Button size="sm" variant="outline" onClick={() => setWords([...words, ""])}>
          <Plus className="w-3.5 h-3.5 mr-1" /> Добавить слово
        </Button>
        <HintText>Вводите слова в правильном порядке — система перемешает их для ученика</HintText>
      </div>
    </div>
  )
}

// ── 6. Translate ──────────────────────────────────────────────────────────────

function TranslateEditor({ initial, onChange }: { initial: { content?: unknown; answer?: unknown }; onChange: (o: EditorOutput) => void }) {
  const ic = initial.content as { source?: string; sourceLang?: string; targetLang?: string; hint?: string } | undefined
  const ia = initial.answer as { answer?: string; alternatives?: string[] } | undefined

  const [source, setSource] = useState(ic?.source ?? "")
  const [sourceLang, setSourceLang] = useState<"ru" | "he">(ic?.sourceLang as "ru" | "he" ?? "ru")
  const [hint, setHint] = useState(ic?.hint ?? "")
  const [answer, setAnswer] = useState(ia?.answer ?? "")
  const [alts, setAlts] = useState((ia?.alternatives ?? []).join(", "))

  const targetLang = sourceLang === "ru" ? "he" : "ru"

  useEffect(() => {
    if (!source || !answer) return
    onChange({
      content: { source, sourceLang, targetLang, hint: hint || undefined },
      correctAnswer: { answer, alternatives: alts ? alts.split(",").map((s) => s.trim()).filter(Boolean) : undefined },
    })
  }, [source, sourceLang, hint, answer, alts])

  return (
    <div className="space-y-4">
      <FieldRow label="Направление перевода">
        <select aria-label="Направление перевода"
          value={sourceLang}
          onChange={(e) => setSourceLang(e.target.value as "ru" | "he")}
          className="w-full px-3 py-2 border border-input bg-background rounded-chip text-small focus:outline-none"
        >
          <option value="ru">Русский → Иврит</option>
          <option value="he">Иврит → Русский</option>
        </select>
      </FieldRow>
      <FieldRow label="Текст для перевода">
        <Input value={source} onChange={(e) => setSource(e.target.value)} dir={sourceLang === "he" ? "rtl" : "ltr"} className={sourceLang === "he" ? "text-right" : ""} placeholder="Введите текст..." />
      </FieldRow>
      <FieldRow label="Подсказка (необязательно)">
        <Input value={hint} onChange={(e) => setHint(e.target.value)} placeholder="Подсказка для ученика..." />
      </FieldRow>
      <FieldRow label="Правильный перевод">
        <Input value={answer} onChange={(e) => setAnswer(e.target.value)} dir={targetLang === "he" ? "rtl" : "ltr"} className={targetLang === "he" ? "text-right" : ""} placeholder="Правильный ответ..." />
      </FieldRow>
      <FieldRow label="Допустимые варианты (через запятую)">
        <Input value={alts} onChange={(e) => setAlts(e.target.value)} placeholder="вариант 1, вариант 2..." />
      </FieldRow>
    </div>
  )
}

// ── 7. Error Correction ───────────────────────────────────────────────────────

function ErrorCorrectionEditor({ initial, onChange }: { initial: { content?: unknown; answer?: unknown }; onChange: (o: EditorOutput) => void }) {
  const ic = initial.content as { text?: string; hint?: string } | undefined
  const ia = initial.answer as { correction?: string } | undefined

  const [text, setText] = useState(ic?.text ?? "")
  const [hint, setHint] = useState(ic?.hint ?? "")
  const [correction, setCorrection] = useState(ia?.correction ?? "")

  useEffect(() => {
    if (!text || !correction) return
    onChange({ content: { text, hint: hint || undefined }, correctAnswer: { correction } })
  }, [text, hint, correction])

  return (
    <div className="space-y-4">
      <FieldRow label="Предложение с ошибкой">
        <Input value={text} onChange={(e) => setText(e.target.value)} dir="rtl" className="text-right" placeholder="אני הולכת לבית הספר (с ошибкой)" />
      </FieldRow>
      <FieldRow label="Подсказка (необязательно)">
        <Input value={hint} onChange={(e) => setHint(e.target.value)} placeholder="Обратите внимание на глагол..." />
      </FieldRow>
      <FieldRow label="Правильный вариант">
        <Input value={correction} onChange={(e) => setCorrection(e.target.value)} dir="rtl" className="text-right" placeholder="Правильное предложение" />
      </FieldRow>
    </div>
  )
}

// ── 8. Verb Form ──────────────────────────────────────────────────────────────

function VerbFormEditor({ initial, onChange }: { initial: { content?: unknown; answer?: unknown }; onChange: (o: EditorOutput) => void }) {
  const ic = initial.content as { verb?: string; instruction?: string; person?: string; tense?: string } | undefined
  const ia = initial.answer as { form?: string; alternatives?: string[] } | undefined

  const [verb, setVerb] = useState(ic?.verb ?? "")
  const [instruction, setInstruction] = useState(ic?.instruction ?? "")
  const [person, setPerson] = useState(ic?.person ?? "")
  const [tense, setTense] = useState(ic?.tense ?? "")
  const [form, setForm] = useState(ia?.form ?? "")
  const [alts, setAlts] = useState((ia?.alternatives ?? []).join(", "))

  useEffect(() => {
    if (!verb || !instruction || !form) return
    onChange({
      content: { verb, instruction, person: person || undefined, tense: tense || undefined },
      correctAnswer: { form, alternatives: alts ? alts.split(",").map((s) => s.trim()).filter(Boolean) : undefined },
    })
  }, [verb, instruction, person, tense, form, alts])

  return (
    <div className="space-y-4">
      <FieldRow label="Глагол (инфинитив)">
        <Input value={verb} onChange={(e) => setVerb(e.target.value)} dir="rtl" className="text-right" placeholder="לכתוב" />
      </FieldRow>
      <FieldRow label="Инструкция">
        <Input value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="Поставьте глагол в настоящее время, 1 л. ед.ч." />
      </FieldRow>
      <div className="grid grid-cols-2 gap-3">
        <FieldRow label="Лицо (необязательно)">
          <Input value={person} onChange={(e) => setPerson(e.target.value)} placeholder="אני / אתה / הוא..." />
        </FieldRow>
        <FieldRow label="Время (необязательно)">
          <Input value={tense} onChange={(e) => setTense(e.target.value)} placeholder="הווה / עבר / עתיד" />
        </FieldRow>
      </div>
      <FieldRow label="Правильная форма">
        <Input value={form} onChange={(e) => setForm(e.target.value)} dir="rtl" className="text-right" placeholder="כותב" />
      </FieldRow>
      <FieldRow label="Допустимые варианты (через запятую)">
        <Input value={alts} onChange={(e) => setAlts(e.target.value)} placeholder="כותב, כותבת" />
      </FieldRow>
    </div>
  )
}

// ── 9. Letter Exercise ────────────────────────────────────────────────────────

function LetterExerciseEditor({ initial, onChange }: { initial: { content?: unknown; answer?: unknown }; onChange: (o: EditorOutput) => void }) {
  const ic = initial.content as { letters?: string[]; instruction?: string; mode?: string } | undefined
  const ia = initial.answer as { answer?: string } | undefined

  const [letters, setLetters] = useState((ic?.letters ?? []).join(", "))
  const [instruction, setInstruction] = useState(ic?.instruction ?? "")
  const [mode, setMode] = useState<"identify" | "write" | "order">(ic?.mode as "identify" | "write" | "order" ?? "identify")
  const [answer, setAnswer] = useState(ia?.answer ?? "")

  useEffect(() => {
    const letArr = letters.split(",").map((s) => s.trim()).filter(Boolean)
    if (!letArr.length || !instruction || !answer) return
    onChange({ content: { letters: letArr, instruction, mode }, correctAnswer: { answer } })
  }, [letters, instruction, mode, answer])

  return (
    <div className="space-y-4">
      <FieldRow label="Режим">
        <select aria-label="Режим" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} className="w-full px-3 py-2 border border-input bg-background rounded-chip text-small">
          <option value="identify">Определить букву</option>
          <option value="write">Написать букву</option>
          <option value="order">Упорядочить</option>
        </select>
      </FieldRow>
      <FieldRow label="Буквы (через запятую)">
        <Input value={letters} onChange={(e) => setLetters(e.target.value)} dir="rtl" className="text-right" placeholder="א, ב, ג" />
      </FieldRow>
      <FieldRow label="Инструкция">
        <Input value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="Как называется эта буква?" />
      </FieldRow>
      <FieldRow label="Правильный ответ">
        <Input value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="алеф" />
      </FieldRow>
    </div>
  )
}

// ── 10. Vowel Exercise ────────────────────────────────────────────────────────

function VowelExerciseEditor({ initial, onChange }: { initial: { content?: unknown; answer?: unknown }; onChange: (o: EditorOutput) => void }) {
  const ic = initial.content as { word?: string; wordWithoutVowels?: string; instruction?: string; options?: string[] } | undefined

  const [word, setWord] = useState(ic?.word ?? "")
  const [wordWithoutVowels, setWordWithoutVowels] = useState(ic?.wordWithoutVowels ?? "")
  const [instruction, setInstruction] = useState(ic?.instruction ?? "Добавьте огласовки к слову")
  const [wrong, setWrong] = useState((ic?.options ?? []).filter((o) => o !== ic?.word).join("\n"))

  useEffect(() => {
    if (!word || !wordWithoutVowels || !instruction) return
    const others = wrong.split("\n").map((w) => w.trim()).filter((w) => w && w !== word)
    // With wrong variants the student picks one; the right one is mixed in among them
    const options = others.length ? [word, ...others].sort(() => Math.random() - 0.5) : undefined
    onChange({ content: { word, wordWithoutVowels, instruction, options }, correctAnswer: { answer: word } })
  }, [word, wordWithoutVowels, instruction, wrong])

  return (
    <div className="space-y-4">
      <FieldRow label="Слово с огласовками (правильный ответ)">
        <Input value={word} onChange={(e) => setWord(e.target.value)} dir="rtl" className="text-right text-lg" placeholder="שָׁלוֹם" />
      </FieldRow>
      <FieldRow label="Слово без огласовок (показывается ученику)">
        <Input value={wordWithoutVowels} onChange={(e) => setWordWithoutVowels(e.target.value)} dir="rtl" className="text-right text-lg" placeholder="שלום" />
      </FieldRow>
      <FieldRow label="Инструкция">
        <Input value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="Добавьте огласовки к слову" />
      </FieldRow>
      <FieldRow label="Неверные варианты (необязательно, по одному в строке)">
        <textarea
          value={wrong}
          onChange={(e) => setWrong(e.target.value)}
          dir="rtl"
          rows={3}
          className="w-full px-3 py-2 border border-input bg-background rounded-chip text-lead text-right"
          placeholder="שַׁלוֹם"
        />
      </FieldRow>
      <HintText>Если указать неверные варианты, ученик будет выбирать из них, а не печатать огласовки сам</HintText>
    </div>
  )
}

// ── 11. Dialogue ──────────────────────────────────────────────────────────────

function DialogueEditor({ initial, onChange }: { initial: { content?: unknown; answer?: unknown }; onChange: (o: EditorOutput) => void }) {
  const ic = initial.content as { lines?: { speaker: string; text: string; isBlank: boolean; blankIndex?: number }[]; context?: string; spoken?: boolean } | undefined

  type Line = { speaker: string; text: string; isBlank: boolean; hint?: string }
  const [context, setContext] = useState(ic?.context ?? "")
  const [spoken, setSpoken] = useState(!!ic?.spoken)
  const [lines, setLines] = useState<Line[]>(ic?.lines?.map((l) => ({ speaker: l.speaker, text: l.text, isBlank: l.isBlank, hint: (l as Line).hint })) ?? [
    { speaker: "א", text: "", isBlank: false },
    { speaker: "ב", text: "", isBlank: true },
  ])

  const blanks = lines.filter((l) => l.isBlank).map((l) => l.text)

  useEffect(() => {
    const filled = lines.filter((l) => l.text || l.isBlank)
    if (filled.length < 2) return
    if (blanks.some((b) => !b)) return
    const linesWithIndex = lines.map((l, i) => ({
      ...l,
      blankIndex: l.isBlank ? lines.filter((ll, j) => j < i && ll.isBlank).length : undefined,
    }))
    onChange({ content: { lines: linesWithIndex, context: context || undefined, spoken: spoken || undefined }, correctAnswer: { answers: blanks } })
  }, [lines, context, spoken])

  return (
    <div className="space-y-4">
      <FieldRow label="Контекст (необязательно)">
        <Input value={context} onChange={(e) => setContext(e.target.value)} placeholder="На рынке, Тель-Авив..." />
      </FieldRow>
      <div className="space-y-2">
        <Label className="text-small">Реплики диалога</Label>
        {lines.map((line, i) => (
          <div key={i} className="space-y-1">
          <div className="flex gap-2 items-start">
            <Input value={line.speaker} onChange={(e) => { const n = [...lines]; n[i] = { ...n[i], speaker: e.target.value }; setLines(n) }} className="w-16 shrink-0 text-center" placeholder="א" />
            <Input
              value={line.text}
              onChange={(e) => { const n = [...lines]; n[i] = { ...n[i], text: e.target.value }; setLines(n) }}
              dir="rtl"
              className="flex-1 text-right"
              placeholder={line.isBlank ? "Правильный ответ..." : "Реплика..."}
            />
            <div className="flex items-center gap-1 shrink-0">
              <input type="checkbox" checked={line.isBlank} onChange={(e) => { const n = [...lines]; n[i] = { ...n[i], isBlank: e.target.checked }; setLines(n) }} id={`blank-${i}`} />
              <label htmlFor={`blank-${i}`} className="text-label text-muted-foreground">пропуск</label>
            </div>
            {lines.length > 2 && (
              <Button aria-label="Удалить строку" size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => setLines(lines.filter((_, j) => j !== i))}>
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
          {line.isBlank && (
            <Input
              value={line.hint ?? ""}
              onChange={(e) => { const n = [...lines]; n[i] = { ...n[i], hint: e.target.value || undefined }; setLines(n) }}
              className="ml-[4.5rem] w-[calc(100%-4.5rem)] h-8 text-label"
              placeholder="Подсказка ученику по-русски (необязательно)"
            />
          )}
          </div>
        ))}
        <Button size="sm" variant="outline" onClick={() => setLines([...lines, { speaker: "", text: "", isBlank: false }])}>
          <Plus className="w-3.5 h-3.5 mr-1" /> Добавить реплику
        </Button>
        <HintText>Отметьте «пропуск» для реплик, которые ученик должен заполнить</HintText>
      </div>
      <label className="flex items-start gap-2 rounded-chip border p-3 text-small">
        <input type="checkbox" checked={spoken} onChange={(e) => setSpoken(e.target.checked)} className="mt-0.5" />
        <span>
          <span className="font-medium">Разговорная практика: ученик отвечает голосом</span>
          <span className="block text-label text-muted-foreground">
            Реплики собеседника озвучиваются, а на месте пропусков ученик говорит ответ вслух. Подсказка по-русски — что сказать;
            иврит ученик может открыть сам. Ответ засчитывается, если узнано 80% слов.
          </span>
        </span>
      </label>
    </div>
  )
}

// ── 12. Written ───────────────────────────────────────────────────────────────

function WrittenEditor({ initial, onChange }: { initial: { content?: unknown; answer?: unknown }; onChange: (o: EditorOutput) => void }) {
  const ic = initial.content as { prompt?: string; promptHe?: string; minWords?: number; hints?: string[] } | undefined
  const ia = initial.answer as { sampleAnswer?: string } | undefined

  const [prompt, setPrompt] = useState(ic?.prompt ?? "")
  const [promptHe, setPromptHe] = useState(ic?.promptHe ?? "")
  const [minWords, setMinWords] = useState(ic?.minWords ?? 0)
  const [hints, setHints] = useState((ic?.hints ?? []).join(", "))
  const [sampleAnswer, setSampleAnswer] = useState(ia?.sampleAnswer ?? "")

  useEffect(() => {
    if (!prompt || !sampleAnswer) return
    onChange({
      content: { prompt, promptHe: promptHe || undefined, minWords: minWords || undefined, hints: hints ? hints.split(",").map((s) => s.trim()).filter(Boolean) : undefined },
      correctAnswer: { sampleAnswer },
    })
  }, [prompt, promptHe, minWords, hints, sampleAnswer])

  return (
    <div className="space-y-4">
      <FieldRow label="Задание (рус)">
        <Input value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Опишите свою семью на иврите..." />
      </FieldRow>
      <FieldRow label="Задание на иврите (необязательно)">
        <Input value={promptHe} onChange={(e) => setPromptHe(e.target.value)} dir="rtl" className="text-right" placeholder="תאר את משפחתך בעברית..." />
      </FieldRow>
      <FieldRow label="Минимальное количество слов (0 = без ограничения)">
        <Input aria-label="Минимальное количество слов" type="number" min={0} value={minWords} onChange={(e) => setMinWords(parseInt(e.target.value) || 0)} />
      </FieldRow>
      <FieldRow label="Подсказки (через запятую)">
        <Input value={hints} onChange={(e) => setHints(e.target.value)} placeholder="אבא, אמא, אח, אחות" />
      </FieldRow>
      <FieldRow label="Образец ответа">
        <textarea
          value={sampleAnswer}
          onChange={(e) => setSampleAnswer(e.target.value)}
          dir="rtl"
          rows={4}
          className="w-full px-3 py-2 border border-input bg-background rounded-chip text-small text-right resize-none focus:outline-none focus:ring-1 focus:ring-ring"
          placeholder="המשפחה שלי גדולה..."
        />
        <HintText>Ученик видит образец только после проверки</HintText>
      </FieldRow>
    </div>
  )
}

// ── 13. Sentence Build ────────────────────────────────────────────────────────

function SentenceBuildEditor({ initial, onChange }: { initial: { content?: unknown; answer?: unknown }; onChange: (o: EditorOutput) => void }) {
  const ic = initial.content as { words?: string[]; instruction?: string } | undefined
  const ia = initial.answer as { sentence?: string; alternatives?: string[] } | undefined

  const [wordsInput, setWordsInput] = useState((ic?.words ?? []).join(", "))
  const [instruction, setInstruction] = useState(ic?.instruction ?? "")
  const [sentence, setSentence] = useState(ia?.sentence ?? "")
  const [alts, setAlts] = useState((ia?.alternatives ?? []).join("\n"))

  useEffect(() => {
    const wordArr = wordsInput.split(",").map((s) => s.trim()).filter(Boolean)
    if (!wordArr.length || !sentence) return
    onChange({
      content: { words: wordArr, instruction: instruction || undefined },
      correctAnswer: { sentence, alternatives: alts ? alts.split("\n").map((s) => s.trim()).filter(Boolean) : undefined },
    })
  }, [wordsInput, instruction, sentence, alts])

  return (
    <div className="space-y-4">
      <FieldRow label="Слова (через запятую — будут перемешаны для ученика)">
        <Input value={wordsInput} onChange={(e) => setWordsInput(e.target.value)} dir="rtl" className="text-right" placeholder="אני, הולך, לבית, הספר, כל, יום" />
      </FieldRow>
      <FieldRow label="Инструкция (необязательно)">
        <Input value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="Составьте предложение из слов" />
      </FieldRow>
      <FieldRow label="Правильное предложение">
        <Input value={sentence} onChange={(e) => setSentence(e.target.value)} dir="rtl" className="text-right" placeholder="אני הולך לבית הספר כל יום" />
      </FieldRow>
      <FieldRow label="Допустимые варианты (каждый с новой строки)">
        <textarea
          value={alts}
          onChange={(e) => setAlts(e.target.value)}
          rows={3}
          dir="rtl"
          className="w-full px-3 py-2 border border-input bg-background rounded-chip text-small text-right resize-none focus:outline-none"
          placeholder="אני הולכת לבית הספר כל יום"
        />
      </FieldRow>
    </div>
  )
}

// ── 14. Listening ─────────────────────────────────────────────────────────────

function ListeningEditor({ initial, onChange }: { initial: { content?: unknown; answer?: unknown }; onChange: (o: EditorOutput) => void }) {
  const ic = initial.content as { audioUrl?: string; transcript?: string; question?: string; options?: string[] } | undefined
  const ia = initial.answer as { answer?: string } | undefined

  const [audioUrl, setAudioUrl] = useState(ic?.audioUrl ?? "")
  const [transcript, setTranscript] = useState(ic?.transcript ?? "")
  const [question, setQuestion] = useState(ic?.question ?? "")
  const [options, setOptions] = useState<string[]>(ic?.options ?? [])
  const [answer, setAnswer] = useState(ia?.answer ?? "")
  const [useOptions, setUseOptions] = useState((ic?.options ?? []).length > 0)

  useEffect(() => {
    if (!question || !answer) return
    onChange({
      content: { audioUrl: audioUrl || undefined, transcript: transcript || undefined, question, options: useOptions && options.filter(Boolean).length ? options.filter(Boolean) : undefined },
      correctAnswer: { answer },
    })
  }, [audioUrl, transcript, question, options, answer, useOptions])

  return (
    <div className="space-y-4">
      <FieldRow label="URL аудиофайла (необязательно)">
        <Input value={audioUrl} onChange={(e) => setAudioUrl(e.target.value)} placeholder="https://..." type="url" />
      </FieldRow>
      <FieldRow label="Текст для чтения / транскрипт (если нет аудио)">
        <textarea
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          dir="rtl"
          rows={3}
          className="w-full px-3 py-2 border border-input bg-background rounded-chip text-small text-right resize-none focus:outline-none"
          placeholder="Текст на иврите..."
        />
      </FieldRow>
      <FieldRow label="Вопрос">
        <Input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="О чём этот текст?" />
      </FieldRow>
      <div className="flex items-center gap-2">
        <input type="checkbox" id="use-opts" checked={useOptions} onChange={(e) => setUseOptions(e.target.checked)} />
        <label htmlFor="use-opts" className="text-small">Добавить варианты ответа</label>
      </div>
      {useOptions && (
        <div className="space-y-1.5">
          {(options.length ? options : ["", ""]).map((opt, i) => (
            <div key={i} className="flex gap-2 items-center">
              <input type="radio" name="listen-correct" checked={answer === opt && Boolean(opt)} onChange={() => setAnswer(opt)} />
              <Input
                value={opt}
                onChange={(e) => {
                  const n = [...(options.length ? options : ["", ""])]
                  n[i] = e.target.value
                  setOptions(n)
                  if (answer === opt) setAnswer(e.target.value)
                }}
                placeholder={`Вариант ${i + 1}`}
              />
              {(options.length || 2) > 2 && (
                <Button aria-label="Удалить вариант" size="icon" variant="ghost" className="h-8 w-8" onClick={() => setOptions(options.filter((_, j) => j !== i))}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              )}
            </div>
          ))}
          <Button size="sm" variant="outline" onClick={() => setOptions([...(options.length ? options : ["", ""]), ""])}>
            <Plus className="w-3.5 h-3.5 mr-1" /> Добавить вариант
          </Button>
        </div>
      )}
      {!useOptions && (
        <FieldRow label="Правильный ответ">
          <Input value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Правильный ответ..." />
        </FieldRow>
      )}
    </div>
  )
}
