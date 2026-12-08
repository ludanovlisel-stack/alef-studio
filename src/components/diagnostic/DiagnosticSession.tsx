"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { getDiagnosticQuestion, submitDiagnosticAnswer } from "@/server/actions/diagnostic"
import { getLevelLabel } from "@/lib/utils"
import { toast } from "sonner"
import { CheckCircle2, XCircle, Loader2, ChevronRight } from "lucide-react"
import { useRouter } from "next/navigation"
import { nikud } from "@/components/ui/nikud-text"

interface QuestionData {
  sessionId: string
  attemptId: string
  level: string
  questionNumber: number
  totalQuestions: number
  question: {
    id: string
    type: string
    section: string
    passage: string | null
    textRu: string
    textHe: string | null
    options: string[] | null
  }
}

interface DiagnosticSessionProps {
  sessionId: string
}

export default function DiagnosticSession({ sessionId }: DiagnosticSessionProps) {
  const router = useRouter()
  const [questionData, setQuestionData] = useState<QuestionData | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null)
  const [showResult, setShowResult] = useState<{
    isCorrect: boolean
    isWriting?: boolean
    explanation?: string | null
    correctAnswer?: string | null
  } | null>(null)
  const [finished, setFinished] = useState(false)
  const [finalLevel, setFinalLevel] = useState<string | null>(null)
  const [levelMessage, setLevelMessage] = useState<string | null>(null)
  const [inputAnswer, setInputAnswer] = useState("")
  const [loadError, setLoadError] = useState(false)

  const loadQuestion = useCallback(async () => {
    setLoading(true)
    setSelectedAnswer(null)
    setInputAnswer("")
    setShowResult(null)
    setLoadError(false)

    try {
      const data = await getDiagnosticQuestion(sessionId)
      setQuestionData(data as QuestionData | null)
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }, [sessionId])

  useEffect(() => {
    loadQuestion()
  }, [loadQuestion])

  async function handleSubmit() {
    if (!questionData) return
    const answer = questionData.question.options ? selectedAnswer : inputAnswer
    if (!answer?.trim()) {
      toast.error("Выберите или введите ответ")
      return
    }

    setSubmitting(true)
    const result = await submitDiagnosticAnswer(
      questionData.sessionId,
      questionData.attemptId,
      questionData.question.id,
      answer
    )

    if (!result.success) {
      toast.error(result.error ?? "Ошибка")
      setSubmitting(false)
      return
    }

    if (result.data?.isFinished) {
      setFinished(true)
      setFinalLevel(result.data.finalLevel as string)
    } else if (result.data?.levelCompleted) {
      const passed = result.data.passed
      setLevelMessage(
        passed
          ? `Уровень пройден! Переходим выше…`
          : `Тест завершён. Ваш уровень определён.`
      )
      if (!passed) {
        setFinished(true)
        setFinalLevel(null)
      }
    }

    if (!result.data?.levelCompleted) {
      setShowResult({
        isCorrect: result.data?.isCorrect ?? false,
        isWriting: result.data?.isWriting ?? false,
        explanation: result.data?.explanation,
        correctAnswer: result.data?.correctAnswer,
      })
    }

    setSubmitting(false)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (finished) {
    return (
      <div className="text-center py-10 space-y-4">
        <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8 text-green-600" />
        </div>
        <h2 className="text-xl font-bold">Диагностика завершена!</h2>
        {finalLevel && (
          <p className="text-muted-foreground">
            Ваш уровень: <strong className="text-foreground">{getLevelLabel(finalLevel, "ru")}</strong>
          </p>
        )}
        <Button onClick={() => router.refresh()}>Смотреть результаты</Button>
      </div>
    )
  }

  if (levelMessage) {
    return (
      <div className="text-center py-10 space-y-4">
        <p className="text-lg font-medium">{levelMessage}</p>
        <Button onClick={() => { setLevelMessage(null); loadQuestion() }}>
          Продолжить
          <ChevronRight className="w-4 h-4 ml-1 rtl:-scale-x-100" />
        </Button>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="text-center py-10 space-y-3">
        <p className="text-muted-foreground">Не удалось загрузить вопрос. Попробуйте ещё раз.</p>
        <Button onClick={loadQuestion}>Повторить</Button>
      </div>
    )
  }

  if (!questionData) {
    return (
      <div className="text-center py-10">
        <p className="text-muted-foreground">Нет доступных вопросов для этого уровня</p>
        <Button className="mt-4" onClick={() => router.push("/student")}>
          На главную
        </Button>
      </div>
    )
  }

  const { question, questionNumber, totalQuestions, level } = questionData
  const progress = ((questionNumber - 1) / totalQuestions) * 100
  const hasOptions = question.options && question.options.length > 0
  const isWriting = question.type === "WRITTEN"
  const sectionLabel = question.section === "READING" ? "Понимание текста" : question.section === "WRITING" ? "Письмо" : "Язык"

  return (
    <div className="space-y-6">
      {/* Progress */}
      <div>
        <div className="flex justify-between text-sm text-muted-foreground mb-2">
          <span>Уровень {getLevelLabel(level, "ru")} · {sectionLabel}</span>
          <span>
            {questionNumber} / {totalQuestions}
          </span>
        </div>
        <div className="h-2 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-primary rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Reading text */}
      {question.passage && (
        <div className="bg-muted/40 border border-border rounded-lg p-5">
          <p className="text-xs text-muted-foreground mb-2">Прочитайте текст</p>
          <p className="hebrew-text text-lg leading-relaxed whitespace-pre-line" dir="rtl">{nikud(question.passage)}</p>
        </div>
      )}

      {/* Question */}
      <div className="bg-card border border-border rounded-lg p-5">
        <p className="text-base font-medium text-foreground leading-relaxed">{nikud(question.textRu)}</p>
        {question.textHe && (
          <p className="text-muted-foreground hebrew-text text-lg mt-3" dir="rtl">
            {nikud(question.textHe)}
          </p>
        )}
      </div>

      {/* Answer options or input */}
      {hasOptions ? (
        <div className="space-y-2">
          {question.options!.map((option) => {
            const isSelected = selectedAnswer === option
            const isCorrectAnswer = showResult && option === /* we don't know correct here */ null
            const isWrong = showResult && isSelected && !showResult.isCorrect
            const isCorrectShown = showResult && isSelected && showResult.isCorrect

            return (
              <button
                key={option}
                type="button"
                disabled={!!showResult || submitting}
                onClick={() => !showResult && setSelectedAnswer(option)}
                className={`w-full text-left px-4 py-3 rounded-lg border transition-all text-sm ${
                  isCorrectShown
                    ? "border-green-500 bg-green-50 text-green-800"
                    : isWrong
                    ? "border-red-400 bg-red-50 text-red-800"
                    : isSelected
                    ? "border-primary bg-primary text-primary-foreground font-semibold shadow-sm"
                    : "border-border hover:border-primary/50 hover:bg-muted/50"
                }`}
              >
                <span className="flex items-center gap-2">
                  {isCorrectShown && <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />}
                  {isWrong && <XCircle className="w-4 h-4 text-red-500 shrink-0" />}
                  {nikud(option)}
                </span>
              </button>
            )
          })}
        </div>
      ) : isWriting ? (
        <div className="space-y-1.5">
          <textarea
            value={inputAnswer}
            onChange={(e) => setInputAnswer(e.target.value)}
            disabled={!!showResult || submitting}
            rows={7}
            dir="rtl"
            maxLength={3000}
            placeholder="Напишите текст на иврите"
            className="hebrew-text w-full px-4 py-3 border border-input bg-background rounded-lg text-base focus:outline-none focus:ring-1 focus:ring-ring"
          />
          <p className="text-xs text-muted-foreground">Пишите как умеете — огласовки не нужны. Текст проверит ChatGPT, а потом посмотрит преподаватель.</p>
        </div>
      ) : (
        <div>
          <input
            type="text"
            dir="rtl"
            value={inputAnswer}
            onChange={(e) => setInputAnswer(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !showResult && handleSubmit()}
            disabled={!!showResult || submitting}
            placeholder="Впишите ответ на иврите"
            className="hebrew-text w-full px-4 py-3 border border-input bg-background rounded-lg text-base focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>
      )}

      {/* Explanation */}
      {showResult && showResult.isWriting && (
        <div className="rounded-lg p-4 text-sm bg-muted/50 border border-border flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-primary" /> Текст принят
        </div>
      )}
      {showResult && !showResult.isWriting && (
        <div
          className={`rounded-lg p-4 text-sm ${
            showResult.isCorrect
              ? "bg-green-50 border border-green-200 text-green-800"
              : "bg-red-50 border border-red-200 text-red-800"
          }`}
        >
          <div className="flex items-center gap-2 font-medium mb-1">
            {showResult.isCorrect ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                Правильно!
              </>
            ) : (
              <>
                <XCircle className="w-4 h-4" />
                Неправильно
              </>
            )}
          </div>
          {showResult.correctAnswer && (
            <p className="mt-1" dir="auto">Правильный ответ: {nikud(showResult.correctAnswer)}</p>
          )}
          {showResult.explanation && (
            <p className="text-xs opacity-80 mt-1">{nikud(showResult.explanation)}</p>
          )}
        </div>
      )}

      {/* Submit / Next */}
      {!showResult ? (
        <Button
          onClick={handleSubmit}
          disabled={submitting || (hasOptions ? !selectedAnswer : !inputAnswer.trim())}
          className="w-full"
        >
          {submitting ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : null}
          {submitting && isWriting ? "Проверяем текст…" : "Ответить"}
        </Button>
      ) : (
        <Button onClick={loadQuestion} className="w-full">
          Следующее задание
          <ChevronRight className="w-4 h-4 ml-2 rtl:-scale-x-100" />
        </Button>
      )}
    </div>
  )
}
