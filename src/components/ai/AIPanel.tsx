"use client"

import { useState, useEffect, useTransition, useRef } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import {
  Sparkles, BookOpen, Zap, CreditCard, MessageSquare,
  Loader2, ChevronDown, AlertCircle, Send, Trash2,
} from "lucide-react"
import {
  generateLessonContent,
  generateExercises,
  generateFlashcards,
  getTeacherLessons,
} from "@/server/actions/ai"

type Lesson = { id: string; titleRu: string; level: string; status: string }
type GenerateTab = "content" | "exercises" | "flashcards"
type Tab = GenerateTab | "chat"
type ChatMessage = { role: "user" | "assistant"; content: string }

const LEVEL_OPTIONS = [
  { value: "ZERO", label: "Нулевой (0)" },
  { value: "ALEF", label: "Алеф (א)" },
  { value: "ALEF_PLUS", label: "Алеф+ (א+)" },
  { value: "BET", label: "Бет (ב)" },
  { value: "GIMEL", label: "Гимель (ג)" },
  { value: "DALET", label: "Далет (ד)" },
]

const CHAT_SUGGESTIONS = [
  "Объясни правило определённого артикля ה",
  "Как строится простое предложение на иврите?",
  "Дай примеры глагола הָלַךְ в разных формах",
  "Создай 5 идей для упражнений по теме «семья»",
]

export function AIPanel() {
  const [tab, setTab] = useState<Tab>("content")
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [loadingLessons, setLoadingLessons] = useState(true)
  const [isPending, startTransition] = useTransition()

  // Generation form state
  const [lessonId, setLessonId] = useState("")
  const [topic, setTopic] = useState("")
  const [level, setLevel] = useState("ZERO")
  const [exCount, setExCount] = useState(5)
  const [fcCount, setFcCount] = useState(10)
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null)

  // Chat state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatInput, setChatInput] = useState("")
  const [streamingText, setStreamingText] = useState("")
  const [isSending, setIsSending] = useState(false)
  const chatEndRef = useRef<HTMLDivElement>(null)
  const chatInputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    getTeacherLessons().then((ls) => {
      setLessons(ls)
      if (ls[0]) { setLessonId(ls[0].id); setLevel(ls[0].level) }
      setLoadingLessons(false)
    })
  }, [])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [chatMessages, streamingText])

  function onLessonChange(id: string) {
    setLessonId(id)
    const l = lessons.find((x) => x.id === id)
    if (l) setLevel(l.level)
    setResult(null)
  }

  function handleGenerate() {
    if (!lessonId) { toast.error("Выберите урок"); return }
    if (!topic.trim()) { toast.error("Введите тему"); return }
    setResult(null)

    startTransition(async () => {
      let res: { success: boolean; error?: string; count?: number; blocks?: unknown[] }
      if (tab === "content") {
        res = await generateLessonContent({ lessonId, topic, level })
        if (res.success) {
          setResult({ ok: true, msg: `Контент сохранён (${(res as { blocks?: unknown[] }).blocks?.length ?? 0} блоков)` })
        }
      } else if (tab === "exercises") {
        res = await generateExercises({ lessonId, count: exCount, topic, level })
        if (res.success) setResult({ ok: true, msg: `Создано ${res.count} упражнений` })
      } else {
        res = await generateFlashcards({ lessonId, count: fcCount, topic, level })
        if (res.success) setResult({ ok: true, msg: `Создано ${res.count} карточек` })
      }
      if (!res.success) {
        setResult({ ok: false, msg: res.error ?? "Ошибка" })
      }
    })
  }

  async function sendChat(text?: string) {
    const message = (text ?? chatInput).trim()
    if (!message || isSending) return

    const userMsg: ChatMessage = { role: "user", content: message }
    const newMsgs = [...chatMessages, userMsg]
    setChatMessages(newMsgs)
    setChatInput("")
    setIsSending(true)
    setStreamingText("")

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: newMsgs.map((m) => ({ role: m.role, content: m.content })),
        }),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Ошибка соединения" }))
        if (res.status === 503) {
          setChatMessages((prev) => [
            ...prev,
            { role: "assistant", content: "⚠️ ANTHROPIC_API_KEY не настроен. Добавьте ключ в .env.local" },
          ])
        } else {
          setChatMessages((prev) => [
            ...prev,
            { role: "assistant", content: `Ошибка: ${err.error ?? "неизвестная ошибка"}` },
          ])
        }
        return
      }

      if (!res.body) throw new Error("No response body")

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let full = ""

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        const chunk = decoder.decode(value, { stream: true })
        for (const line of chunk.split("\n")) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6).trim()
            if (data === "[DONE]") break
            try {
              const parsed = JSON.parse(data) as { text?: string }
              if (parsed.text) {
                full += parsed.text
                setStreamingText(full)
              }
            } catch {
              // skip malformed lines
            }
          }
        }
      }

      setChatMessages((prev) => [...prev, { role: "assistant", content: full }])
    } catch {
      setChatMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Ошибка соединения с ИИ" },
      ])
    } finally {
      setIsSending(false)
      setStreamingText("")
      chatInputRef.current?.focus()
    }
  }

  const tabs: Array<{ id: Tab; label: string; icon: React.ElementType }> = [
    { id: "content", label: "Контент", icon: BookOpen },
    { id: "exercises", label: "Упражнения", icon: Zap },
    { id: "flashcards", label: "Карточки", icon: CreditCard },
    { id: "chat", label: "Чат", icon: MessageSquare },
  ]

  return (
    <div className="p-6 max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-violet-100 dark:bg-violet-900 flex items-center justify-center">
          <Sparkles className="w-5 h-5 text-violet-600 dark:text-violet-300" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">ИИ-помощник</h1>
          <p className="text-sm text-muted-foreground">Генерация учебных материалов на основе Claude AI</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-muted/50 rounded-xl p-1">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => { setTab(id); setResult(null) }}
            className={cn(
              "flex-1 flex items-center justify-center gap-2 py-2 px-3 text-sm rounded-lg transition-all",
              tab === id
                ? "bg-background text-foreground shadow-sm font-medium"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </div>

      {/* Chat tab */}
      {tab === "chat" && (
        <div className="flex flex-col gap-3">
          {/* Messages area */}
          <div
            className="flex flex-col gap-3 overflow-y-auto rounded-xl border bg-muted/20 p-4"
            style={{ minHeight: "360px", maxHeight: "480px" }}
          >
            {chatMessages.length === 0 && !streamingText && (
              <div className="flex flex-col items-center justify-center flex-1 py-8 gap-4">
                <div className="w-12 h-12 rounded-full bg-violet-100 dark:bg-violet-900 flex items-center justify-center">
                  <MessageSquare className="w-6 h-6 text-violet-600 dark:text-violet-300" />
                </div>
                <div className="text-center">
                  <p className="text-sm font-medium text-foreground">Задайте вопрос по ивриту</p>
                  <p className="text-xs text-muted-foreground mt-1">Методика, грамматика, примеры</p>
                </div>
                <div className="flex flex-wrap gap-2 justify-center">
                  {CHAT_SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      onClick={() => sendChat(s)}
                      className="text-xs px-3 py-1.5 rounded-full border border-border bg-background hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {chatMessages.map((msg, i) => (
              <div key={i} className={cn("flex", msg.role === "user" ? "justify-end" : "justify-start")}>
                <div
                  className={cn(
                    "max-w-[82%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap",
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground rounded-br-sm"
                      : "bg-background border text-foreground rounded-bl-sm shadow-sm"
                  )}
                >
                  {msg.content}
                </div>
              </div>
            ))}

            {/* Streaming response */}
            {streamingText && (
              <div className="flex justify-start">
                <div className="max-w-[82%] rounded-2xl rounded-bl-sm px-4 py-2.5 text-sm bg-background border text-foreground shadow-sm whitespace-pre-wrap">
                  {streamingText}
                  <span className="inline-block w-1.5 h-4 bg-primary ml-0.5 animate-pulse align-middle rounded-sm" />
                </div>
              </div>
            )}

            {/* Typing indicator */}
            {isSending && !streamingText && (
              <div className="flex justify-start">
                <div className="bg-background border rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm">
                  <div className="flex gap-1.5 items-center">
                    <span className="w-2 h-2 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: "0ms" }} />
                    <span className="w-2 h-2 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: "150ms" }} />
                    <span className="w-2 h-2 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: "300ms" }} />
                  </div>
                </div>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Input area */}
          <div className="flex gap-2 items-end">
            <textarea
              ref={chatInputRef}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault()
                  sendChat()
                }
              }}
              placeholder="Задайте вопрос... (Enter — отправить, Shift+Enter — новая строка)"
              rows={2}
              disabled={isSending}
              className="flex-1 px-3 py-2.5 bg-background border border-input rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
            />
            <div className="flex flex-col gap-1">
              <Button
                onClick={() => sendChat()}
                disabled={isSending || !chatInput.trim()}
                size="sm"
                className="px-3 py-2 h-auto"
              >
                {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </Button>
              {chatMessages.length > 0 && (
                <button
                  onClick={() => { setChatMessages([]); setStreamingText("") }}
                  className="p-2 text-muted-foreground hover:text-destructive transition-colors rounded"
                  title="Очистить чат"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* API key notice */}
          <div className="px-4 py-3 bg-muted/50 rounded-lg text-xs text-muted-foreground">
            Для работы чата добавьте <code className="font-mono bg-background px-1 py-0.5 rounded">ANTHROPIC_API_KEY</code> в <code className="font-mono bg-background px-1 py-0.5 rounded">.env.local</code>
          </div>
        </div>
      )}

      {/* Generation tabs */}
      {tab !== "chat" && (
        <div className="space-y-4">
          {/* Lesson selector */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Урок</label>
            {loadingLessons ? (
              <div className="h-10 bg-muted rounded-lg animate-pulse" />
            ) : lessons.length === 0 ? (
              <p className="text-sm text-muted-foreground">Нет уроков. Сначала создайте урок.</p>
            ) : (
              <div className="relative">
                <select
                  value={lessonId}
                  onChange={(e) => onLessonChange(e.target.value)}
                  className="w-full h-10 pl-3 pr-9 bg-background border border-input rounded-lg text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {lessons.map((l) => (
                    <option key={l.id} value={l.id}>{l.titleRu}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-3 w-4 h-4 text-muted-foreground pointer-events-none" />
              </div>
            )}
          </div>

          {/* Level selector */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Уровень</label>
            <div className="relative">
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="w-full h-10 pl-3 pr-9 bg-background border border-input rounded-lg text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {LEVEL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-3 w-4 h-4 text-muted-foreground pointer-events-none" />
            </div>
          </div>

          {/* Topic */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              {tab === "content" ? "Тема / запрос для генерации" :
               tab === "exercises" ? "Тема упражнений" : "Тема словаря"}
            </label>
            <textarea
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={
                tab === "content"
                  ? "Например: алфавит иврита, буквы алеф-бет, произношение"
                  : tab === "exercises"
                  ? "Например: числа от 1 до 10, приветствия, дни недели"
                  : "Например: семья, дом, еда, природа"
              }
              rows={3}
              className="w-full px-3 py-2 bg-background border border-input rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          {/* Count selector for exercises / flashcards */}
          {tab === "exercises" && (
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Количество упражнений: {exCount}
              </label>
              <input
                type="range" min={1} max={15} value={exCount}
                onChange={(e) => setExCount(Number(e.target.value))}
                className="w-full accent-primary"
              />
              <div className="flex justify-between text-xs text-muted-foreground mt-1">
                <span>1</span><span>15</span>
              </div>
            </div>
          )}
          {tab === "flashcards" && (
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Количество карточек: {fcCount}
              </label>
              <input
                type="range" min={3} max={20} value={fcCount}
                onChange={(e) => setFcCount(Number(e.target.value))}
                className="w-full accent-primary"
              />
              <div className="flex justify-between text-xs text-muted-foreground mt-1">
                <span>3</span><span>20</span>
              </div>
            </div>
          )}

          {/* Result */}
          {result && (
            <div className={cn(
              "flex items-start gap-2.5 px-4 py-3 rounded-lg text-sm",
              result.ok
                ? "bg-green-50 dark:bg-green-950/30 text-green-800 dark:text-green-200 border border-green-200 dark:border-green-800"
                : "bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-200 border border-red-200 dark:border-red-800"
            )}>
              {!result.ok && <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
              <span>{result.ok ? "✓ " : ""}{result.msg}</span>
            </div>
          )}

          {/* Generate button */}
          <Button
            onClick={handleGenerate}
            disabled={isPending || loadingLessons || !lessonId}
            className="w-full gap-2"
            size="lg"
          >
            {isPending ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Генерирую...</>
            ) : (
              <><Sparkles className="w-4 h-4" />
                {tab === "content" ? "Сгенерировать контент урока" :
                 tab === "exercises" ? `Создать ${exCount} упражнений` :
                 `Создать ${fcCount} карточек`}
              </>
            )}
          </Button>

          {/* Hint */}
          <p className="text-xs text-muted-foreground text-center">
            {tab === "content"
              ? "Контент будет сохранён в урок и заменит существующий"
              : tab === "exercises"
              ? "Упражнения добавятся в конец существующего списка"
              : "Карточки добавятся к словарю урока"}
          </p>

          {/* API key notice */}
          <div className="mt-4 px-4 py-3 bg-muted/50 rounded-lg text-xs text-muted-foreground">
            Для работы ИИ-генерации добавьте <code className="font-mono bg-background px-1 py-0.5 rounded">ANTHROPIC_API_KEY</code> в <code className="font-mono bg-background px-1 py-0.5 rounded">.env.local</code>
          </div>
        </div>
      )}
    </div>
  )
}
