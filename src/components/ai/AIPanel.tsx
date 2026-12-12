"use client"

import { useState, useEffect, useTransition, useRef, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import {
  Sparkles, BookOpen, Zap, CreditCard, MessageSquare,
  Loader2, ChevronDown, AlertCircle, Send, Trash2, Library,
  CheckCircle2, Folder, User, PlusCircle, Paperclip, Mic, MicOff, X, Image,
} from "lucide-react"
import {
  generateLessonContent,
  getLessonWriters,
  generateExercises,
  generateFlashcards,
  getTeacherLessons,
  getMaterialsForAI,
  getStudentsForAI,
  createLessonFromChat,
} from "@/server/actions/ai"
import { generateFullLessonSteps } from "@/lib/generate-lesson-client"
import { CHATGPT_EFFORTS, isRetryableWriterError } from "@/lib/writer-effort"

type Lesson = { id: string; titleRu: string; level: string; status: string }
type Material = { id: string; title: string; type: string; extractedText: string | null; folder: string | null }
type Student = { id: string; firstName: string; lastName: string; currentLevel: string; goals: string | null }
type Tab = "full" | "content" | "exercises" | "flashcards" | "chat"
type ImageAttachment = { base64: string; mediaType: string; preview: string }
type ChatMessage = {
  role: "user" | "assistant"
  content: string
  images?: ImageAttachment[]
  timestamp?: string
}

const LEVEL_OPTIONS = [
  { value: "ZERO", label: "А0" },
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
  const [tab, setTab] = useState<Tab>("full")
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [materials, setMaterials] = useState<Material[]>([])
  const [loadingLessons, setLoadingLessons] = useState(true)
  const [isPending, startTransition] = useTransition()

  // Form state
  const [lessonId, setLessonId] = useState("")
  const [topic, setTopic] = useState("")
  const [level, setLevel] = useState("ZERO")
  const [exCount, setExCount] = useState(8)
  const [fcCount, setFcCount] = useState(15)
  const [selectedMaterialIds, setSelectedMaterialIds] = useState<string[]>([])
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null)

  // Full-lesson streaming state
  const [isGenerating, setIsGenerating] = useState(false)
  // Who writes the lesson text (full lesson and content tabs); ChatGPT only when its key is set
  const [writer, setWriter] = useState<"claude" | "chatgpt">("claude")
  const [chatgptReady, setChatgptReady] = useState(false)
  const [generateStatus, setGenerateStatus] = useState("")

  // Chat state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatInput, setChatInput] = useState("")
  const [streamingText, setStreamingText] = useState("")
  const [isSending, setIsSending] = useState(false)
  const chatEndRef = useRef<HTMLDivElement>(null)
  const chatInputRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Attachments & voice
  const [pendingImages, setPendingImages] = useState<ImageAttachment[]>([])
  const [isRecording, setIsRecording] = useState(false)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null)

  // Student context for chat
  const [students, setStudents] = useState<Student[]>([])
  const [selectedStudentId, setSelectedStudentId] = useState<string>("")
  const [isCreatingLesson, setIsCreatingLesson] = useState(false)
  const [createdLessonId, setCreatedLessonId] = useState<string | null>(null)
  const [historyLoaded, setHistoryLoaded] = useState(false)

  function chatStorageKey(studentId: string) {
    return `ai-chat-history:${studentId || "general"}`
  }

  function loadHistory(studentId: string) {
    try {
      const raw = localStorage.getItem(chatStorageKey(studentId))
      if (raw) {
        const parsed = JSON.parse(raw) as ChatMessage[]
        // Strip base64 image data from loaded history to save memory (keep previews as placeholder)
        return parsed.map((m) => ({
          ...m,
          images: m.images?.map((img) => ({ ...img, base64: "", preview: img.preview })),
        }))
      }
    } catch { /* ignore */ }
    return []
  }

  function saveHistory(msgs: ChatMessage[], studentId: string) {
    try {
      // Save without base64 to avoid hitting localStorage limits
      const toSave = msgs.slice(-80).map((m) => ({
        ...m,
        images: m.images?.map((img) => ({ ...img, base64: "", preview: "" })),
      }))
      localStorage.setItem(chatStorageKey(studentId), JSON.stringify(toSave))
    } catch { /* storage full — ignore */ }
  }

  function clearHistory(studentId: string) {
    try { localStorage.removeItem(chatStorageKey(studentId)) } catch { /* ignore */ }
  }

  useEffect(() => {
    getTeacherLessons().then((ls) => {
      setLessons(ls)
      // «Переделать с ИИ» on a lesson page opens the panel on that lesson
      const wanted = new URLSearchParams(window.location.search).get("lessonId")
      const first = ls.find((l) => l.id === wanted) ?? ls[0]
      if (first) { setLessonId(first.id); setLevel(first.level); if (wanted === first.id) setTopic(first.titleRu) }
      setLoadingLessons(false)
    })
    getLessonWriters().then((w) => setChatgptReady(w.chatgpt)).catch(() => {})
    getMaterialsForAI().then(setMaterials)
    getStudentsForAI().then(setStudents)
    // Load general chat history on first mount
    const history = loadHistory("")
    if (history.length) setChatMessages(history)
    setHistoryLoaded(true)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Load history when student changes
  useEffect(() => {
    if (!historyLoaded) return
    const history = loadHistory(selectedStudentId)
    setChatMessages(history)
    setCreatedLessonId(null)
    setPendingImages([])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStudentId])

  // Save history whenever messages change
  useEffect(() => {
    if (!historyLoaded || chatMessages.length === 0) return
    saveHistory(chatMessages, selectedStudentId)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatMessages])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [chatMessages, streamingText])

  function onLessonChange(id: string) {
    setLessonId(id)
    const l = lessons.find((x) => x.id === id)
    if (l) setLevel(l.level)
    setResult(null)
  }

  const materialContext = selectedMaterialIds.length > 0
    ? materials
        .filter(m => selectedMaterialIds.includes(m.id))
        .map(m => m.extractedText)
        .filter(Boolean)
        .join("\n\n---\n\n") || undefined
    : undefined

  // Group materials by folder for display
  const materialGroups: { folder: string | null; items: Material[] }[] = []
  {
    const byFolder = new Map<string, Material[]>()
    const noFolder: Material[] = []
    for (const m of materials) {
      if (m.folder) {
        if (!byFolder.has(m.folder)) byFolder.set(m.folder, [])
        byFolder.get(m.folder)!.push(m)
      } else {
        noFolder.push(m)
      }
    }
    for (const [f, items] of byFolder) materialGroups.push({ folder: f, items })
    if (noFolder.length > 0) materialGroups.push({ folder: null, items: noFolder })
  }

  function handleGenerate() {
    if (!lessonId) { toast.error("Выберите урок"); return }
    if (!topic.trim()) { toast.error("Введите тему"); return }
    setResult(null)

    if (tab === "full") {
      setIsGenerating(true)
      setGenerateStatus("Начинаю...")
      generateFullLessonSteps({ lessonId, topic, level, exCount, fcCount, materialContext, writer, replace: true }, (text) => setGenerateStatus(text))
        .then((r) => setResult({ ok: true, msg: `Урок готов: ${r.blocksCount} блоков · ${r.exercisesCount} упражнений · ${r.flashcardsCount} карточек` }))
        .catch((err: unknown) => setResult({ ok: false, msg: err instanceof Error ? err.message : "Ошибка генерации" }))
        .finally(() => setIsGenerating(false))
      return
    }

    startTransition(async () => {
      if (tab === "content") {
        // ChatGPT may not finish a long lesson within the server's 5 minutes: then it tries again, thinking less
        const efforts = writer === "chatgpt" ? CHATGPT_EFFORTS : (["high"] as const)
        let res: Awaited<ReturnType<typeof generateLessonContent>> = { success: false, error: "ChatGPT не успел написать урок. Попробуйте ещё раз или выберите Claude." }
        for (let i = 0; i < efforts.length; i++) {
          if (i > 0) setResult({ ok: true, msg: "Урок получился длинным — ChatGPT пишет его ещё раз, быстрее..." })
          try {
            res = await generateLessonContent({ lessonId, topic, level, writer, effort: efforts[i] })
          } catch (err) {
            // The server was cut off: the call itself fails
            const message = err instanceof Error ? err.message : String(err)
            res = { success: false, error: isRetryableWriterError(message) || writer === "chatgpt" ? "ChatGPT не успел написать урок. Попробуйте ещё раз или выберите Claude." : message }
            if (writer === "chatgpt") continue
            break
          }
          if (res.success || !isRetryableWriterError(res.error ?? "")) break
        }
        if (res.success) {
          setResult({ ok: true, msg: `Контент сохранён (${(res.blocks?.length ?? 0)} блоков)` })
        } else {
          setResult({ ok: false, msg: res.error ?? "Ошибка" })
        }
      } else if (tab === "exercises") {
        const res = await generateExercises({ lessonId, count: exCount, topic, level })
        if (res.success) setResult({ ok: true, msg: `Создано ${res.count} упражнений` })
        else setResult({ ok: false, msg: res.error ?? "Ошибка" })
      } else {
        const res = await generateFlashcards({ lessonId, count: fcCount, topic, level })
        if (res.success) setResult({ ok: true, msg: `Создано ${res.count} карточек` })
        else setResult({ ok: false, msg: res.error ?? "Ошибка" })
      }
    })
  }

  const selectedStudent = students.find((s) => s.id === selectedStudentId)

  const buildStudentContext = useCallback(() => {
    if (!selectedStudent) return undefined
    const levelLabel: Record<string, string> = {
      ZERO: "A0", ALEF: "Алеф", ALEF_PLUS: "Алеф+",
      BET: "Бет", GIMEL: "Гимель", DALET: "Далет", HE: "Хей", YAEL: "YAEL",
    }
    // Only what the assistant needs: level and goals, no name or contacts (see the privacy policy)
    return `Контекст ученика: уровень ${levelLabel[selectedStudent.currentLevel] ?? selectedStudent.currentLevel}${selectedStudent.goals ? `, цели: ${selectedStudent.goals}` : ""}. Адаптируй ответы к уровню и целям этого ученика.`
  }, [selectedStudent])

  async function sendChat(text?: string) {
    const message = (text ?? chatInput).trim()
    if (!message || isSending) return

    const capturedImages = [...pendingImages]
    const userMsg: ChatMessage = { role: "user", content: message, images: capturedImages.length ? capturedImages : undefined, timestamp: new Date().toISOString() }
    const newMsgs = [...chatMessages, userMsg]
    setChatMessages(newMsgs)
    setChatInput("")
    setPendingImages([])
    setIsSending(true)
    setStreamingText("")

    // Build API messages — convert image attachments to Anthropic content blocks
    // Skip images with empty base64 (stripped when loaded from localStorage)
    type ApiContent = string | Array<{ type: "text"; text: string } | { type: "image"; source: { type: "base64"; media_type: string; data: string } }>
    const apiMessages: { role: string; content: ApiContent }[] = newMsgs.map((m) => {
      const validImages = m.images?.filter((img) => img.base64)
      if (validImages?.length) {
        const blocks: Array<{ type: "text"; text: string } | { type: "image"; source: { type: "base64"; media_type: string; data: string } }> = [
          ...validImages.map((img) => ({
            type: "image" as const,
            source: { type: "base64" as const, media_type: img.mediaType, data: img.base64 },
          })),
          { type: "text" as const, text: m.content || "Что на этом изображении?" },
        ]
        return { role: m.role, content: blocks }
      }
      return { role: m.role, content: m.content }
    })

    const abortCtrl = new AbortController()
    // Reset silence timer each time data arrives — abort if silent for 15s
    // (server sends heartbeat pings every 2s, so 15s means a real dead connection)
    let silenceTimer: ReturnType<typeof setTimeout> | null = null
    const resetSilence = () => {
      if (silenceTimer) clearTimeout(silenceTimer)
      silenceTimer = setTimeout(() => abortCtrl.abort(), 15000)
    }
    resetSilence()

    let full = ""
    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        signal: abortCtrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: apiMessages,
          studentContext: buildStudentContext(),
        }),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }))
        setChatMessages((prev) => [
          ...prev,
          { role: "assistant", content: res.status === 503
            ? "⚠️ ANTHROPIC_API_KEY не настроен."
            : res.status === 413
            ? "⚠️ Файл слишком большой. Попробуйте меньшее изображение."
            : `Ошибка: ${err.error ?? "неизвестная ошибка"}` },
        ])
        return
      }

      if (!res.body) throw new Error("No response body")
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ""
      let done2 = false

      while (!done2) {
        const { done, value } = await reader.read()
        if (done) break
        resetSilence()
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split("\n")
        buffer = lines.pop() ?? ""
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue
          const data = line.slice(6).trim()
          if (data === "[DONE]") { done2 = true; break }
          try {
            const parsed = JSON.parse(data) as { text?: string; error?: string }
            if (parsed.error) { full = `⚠️ ${parsed.error}`; done2 = true; break }
            if (parsed.text) { full += parsed.text; setStreamingText(full) }
          } catch { /* skip malformed event */ }
        }
      }

      setChatMessages((prev) => [
        ...prev,
        { role: "assistant", content: full.trim() || "⚠️ Не удалось получить ответ. Попробуйте снова.", timestamp: new Date().toISOString() },
      ])
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === "AbortError"
      setChatMessages((prev) => [
        ...prev,
        { role: "assistant", content: full.trim()
          ? `${full.trim()}\n\n_(ответ прерван)_`
          : isAbort ? "⚠️ Нет ответа — попробуйте ещё раз." : "Ошибка соединения с ИИ", timestamp: new Date().toISOString() },
      ])
    } finally {
      if (silenceTimer) clearTimeout(silenceTimer)
      setIsSending(false)
      setStreamingText("")
      chatInputRef.current?.focus()
    }
  }

  async function compressImage(file: File): Promise<{ base64: string; mediaType: string }> {
    return new Promise((resolve) => {
      const img = new window.Image()
      const url = URL.createObjectURL(file)
      img.onload = () => {
        URL.revokeObjectURL(url)
        const MAX = 1024
        let { width, height } = img
        if (width > MAX || height > MAX) {
          if (width > height) { height = Math.round(height * MAX / width); width = MAX }
          else { width = Math.round(width * MAX / height); height = MAX }
        }
        const canvas = document.createElement("canvas")
        canvas.width = width; canvas.height = height
        canvas.getContext("2d")!.drawImage(img, 0, 0, width, height)
        const base64 = canvas.toDataURL("image/jpeg", 0.8).split(",")[1]
        resolve({ base64, mediaType: "image/jpeg" })
      }
      img.src = url
    })
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    if (!files.length) return
    const newImages: ImageAttachment[] = []
    for (const file of files) {
      if (!file.type.startsWith("image/")) continue
      const preview = URL.createObjectURL(file)
      const { base64, mediaType } = await compressImage(file)
      newImages.push({ base64, mediaType, preview })
    }
    setPendingImages((prev) => [...prev, ...newImages])
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  function toggleVoice() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any
    const SpeechRec = w.SpeechRecognition ?? w.webkitSpeechRecognition
    if (!SpeechRec) {
      toast.error("Ваш браузер не поддерживает распознавание речи (попробуйте Chrome)")
      return
    }
    if (isRecording) {
      recognitionRef.current?.stop()
      setIsRecording(false)
      return
    }
    const rec = new SpeechRec()
    rec.lang = "ru-RU"
    rec.continuous = false
    rec.interimResults = false
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (event: any) => {
      const transcript = event.results[0]?.[0]?.transcript ?? ""
      if (transcript) setChatInput((prev: string) => prev ? `${prev} ${transcript}` : transcript)
    }
    rec.onerror = () => setIsRecording(false)
    rec.onend = () => setIsRecording(false)
    rec.start()
    recognitionRef.current = rec
    setIsRecording(true)
  }

  async function handleCreateLesson() {
    if (chatMessages.length < 2) return
    setIsCreatingLesson(true)
    setCreatedLessonId(null)
    try {
      const chatLevel = selectedStudent?.currentLevel ?? level
      const res = await createLessonFromChat({
        conversation: chatMessages,
        studentId: selectedStudentId || undefined,
        level: chatLevel,
        exCount: 6,
        fcCount: 10,
      })
      if (res.success) {
        setCreatedLessonId(res.lessonId)
        toast.success(`Урок «${res.lessonTitle}» создан — ${res.blocksCount} блоков · ${res.exercisesCount} упражнений · ${res.flashcardsCount} карточек`)
      } else {
        toast.error(res.error ?? "Ошибка при создании урока")
      }
    } catch {
      toast.error("Не удалось создать урок")
    } finally {
      setIsCreatingLesson(false)
    }
  }

  const tabs: Array<{ id: Tab; label: string; icon: React.ElementType }> = [
    { id: "full", label: "Полный урок", icon: Sparkles },
    { id: "content", label: "Контент", icon: BookOpen },
    { id: "exercises", label: "Упражнения", icon: Zap },
    { id: "flashcards", label: "Карточки", icon: CreditCard },
    { id: "chat", label: "Чат", icon: MessageSquare },
  ]

  return (
    <div className="p-6 max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-violet-100 flex items-center justify-center">
          <Sparkles className="w-5 h-5 text-violet-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">ИИ-помощник</h1>
          <p className="text-sm text-muted-foreground">Генерация учебных материалов на основе Claude AI</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-muted/50 rounded-xl p-1 overflow-x-auto">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => { setTab(id); setResult(null) }}
            className={cn(
              "flex-shrink-0 flex items-center justify-center gap-2 py-2 px-3 text-sm rounded-lg transition-all",
              tab === id
                ? "lx-btn-sand font-medium"
                : "text-muted-foreground hover:text-foreground",
              id === "full" && tab !== id && "text-violet-500 hover:text-violet-700"
            )}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">{label}</span>
          </button>
        ))}
      </div>

      {/* Chat tab */}
      {tab === "chat" && (
        <div className="flex flex-col gap-3">

          {/* Student selector */}
          {students.length > 0 && (
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-muted-foreground shrink-0" />
              <div className="relative flex-1">
                <select
                  aria-label="Ученик"
                  value={selectedStudentId}
                  onChange={(e) => {
                    setSelectedStudentId(e.target.value)
                  }}
                  className="w-full h-9 ps-3 pe-9 bg-background border border-input rounded-lg text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Без привязки к ученику</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.firstName} {s.lastName} · {s.currentLevel}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute end-3 top-2.5 w-4 h-4 text-muted-foreground pointer-events-none" />
              </div>
            </div>
          )}

          <div
            className="flex flex-col gap-3 overflow-y-auto rounded-xl border bg-muted/20 p-4"
            style={{ minHeight: "360px", maxHeight: "480px" }}
          >
            {chatMessages.length === 0 && !streamingText && (
              <div className="flex flex-col items-center justify-center flex-1 py-8 gap-4">
                <div className="w-12 h-12 rounded-full bg-violet-100 flex items-center justify-center">
                  <MessageSquare className="w-6 h-6 text-violet-600" />
                </div>
                <div className="text-center">
                  {selectedStudent ? (
                    <>
                      <p className="text-sm font-medium text-foreground">
                        Контекст: {selectedStudent.firstName} {selectedStudent.lastName}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Уровень {selectedStudent.currentLevel}{selectedStudent.goals ? ` · ${selectedStudent.goals.slice(0, 60)}` : ""}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-medium text-foreground">Задайте вопрос по ивриту</p>
                      <p className="text-xs text-muted-foreground mt-1">Методика, грамматика, примеры</p>
                    </>
                  )}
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
            {chatMessages.map((msg, i) => {
              const msgDate = msg.timestamp ? new Date(msg.timestamp).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }) : null
              const prevDate = i > 0 && chatMessages[i - 1].timestamp
                ? new Date(chatMessages[i - 1].timestamp!).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" })
                : null
              const showDateSep = msgDate && msgDate !== prevDate
              return (
                <div key={i}>
                  {showDateSep && (
                    <div className="flex items-center gap-2 my-2">
                      <div className="flex-1 h-px bg-border" />
                      <span className="text-xs text-muted-foreground px-2 shrink-0">{msgDate}</span>
                      <div className="flex-1 h-px bg-border" />
                    </div>
                  )}
                  <div className={cn("flex", msg.role === "user" ? "justify-end" : "justify-start")}>
                    <div className={cn(
                      "max-w-[82%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap",
                      msg.role === "user"
                        ? "bg-primary text-primary-foreground rounded-ee-sm"
                        : "bg-background border text-foreground rounded-es-sm shadow-sm"
                    )}>
                      {msg.images && msg.images.length > 0 && (
                        <div className="flex gap-1.5 flex-wrap mb-2">
                          {msg.images.map((img, j) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img key={j} src={img.preview} alt="" className="w-24 h-24 object-cover rounded-lg" />
                          ))}
                        </div>
                      )}
                      {msg.content}
                    </div>
                  </div>
                </div>
              )
            })}
            {streamingText && (
              <div className="flex justify-start">
                <div className="max-w-[82%] rounded-2xl rounded-es-sm px-4 py-2.5 text-sm bg-background border text-foreground shadow-sm whitespace-pre-wrap">
                  {streamingText}
                  <span className="inline-block w-1.5 h-4 bg-primary ms-0.5 animate-pulse align-middle rounded-sm" />
                </div>
              </div>
            )}
            {isSending && !streamingText && (
              <div className="flex justify-start">
                <div className="bg-background border rounded-2xl rounded-es-sm px-4 py-3 shadow-sm">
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
          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleFileSelect}
          />

          {/* Pending image previews */}
          {pendingImages.length > 0 && (
            <div className="flex gap-2 flex-wrap">
              {pendingImages.map((img, i) => (
                <div key={i} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.preview} alt="" className="w-16 h-16 object-cover rounded-lg border" />
                  <button aria-label="Убрать картинку"
                    onClick={() => setPendingImages((prev) => prev.filter((_, idx) => idx !== i))}
                    className="absolute -top-1.5 -end-1.5 w-5 h-5 rounded-full bg-background border border-border flex items-center justify-center hover:bg-destructive hover:text-white transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-2 items-end">
            <div className="flex flex-col gap-1 shrink-0">
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isSending}
                className="p-2 text-muted-foreground hover:text-foreground disabled:opacity-50 transition-colors rounded-lg hover:bg-muted"
                title="Прикрепить фото"
              >
                <Paperclip className="w-4 h-4" />
              </button>
              <button
                onClick={toggleVoice}
                disabled={isSending}
                className={cn(
                  "p-2 transition-colors rounded-lg",
                  isRecording
                    ? "text-red-500 bg-red-50 hover:bg-red-100 animate-pulse"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-50"
                )}
                title={isRecording ? "Остановить запись" : "Надиктовать текст"}
              >
                {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            </div>
            <textarea
              ref={chatInputRef}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChat() } }}
              placeholder="Задайте вопрос... (Enter — отправить, Shift+Enter — новая строка)"
              rows={2}
              disabled={isSending}
              className="flex-1 px-3 py-2.5 bg-background border border-input rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
            />
            <div className="flex flex-col gap-1">
              <Button aria-label="Отправить" onClick={() => sendChat()} disabled={isSending || (!chatInput.trim() && !pendingImages.length)} size="sm" className="px-3 py-2 h-auto">
                {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </Button>
            </div>
          </div>

          {/* New chat / clear history */}
          {chatMessages.length > 0 && (
            <button
              onClick={() => {
                setChatMessages([])
                setStreamingText("")
                setCreatedLessonId(null)
                setPendingImages([])
                clearHistory(selectedStudentId)
              }}
              disabled={isSending}
              className="flex items-center justify-center gap-1.5 w-full py-1.5 text-xs text-muted-foreground hover:text-destructive border border-dashed border-border hover:border-destructive/50 rounded-lg transition-colors disabled:opacity-50"
            >
              <Trash2 className="w-3 h-3" />
              Новый чат (очистить историю)
            </button>
          )}

          {/* Create lesson from chat */}
          {chatMessages.length >= 4 && !createdLessonId && (
            <Button
              onClick={handleCreateLesson}
              disabled={isCreatingLesson || isSending}
              className="w-full gap-2 bg-violet-600 hover:bg-violet-700 text-white"
              size="lg"
            >
              {isCreatingLesson ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Создаю урок из беседы... (~1 мин)
                </>
              ) : (
                <>
                  <PlusCircle className="w-4 h-4" />
                  Создать урок из этой беседы
                </>
              )}
            </Button>
          )}

          {/* Link to created lesson */}
          {createdLessonId && (
            <a
              href={`/teacher/lessons/${createdLessonId}`}
              className="flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-green-50 border border-green-200 text-green-800 text-sm font-medium hover:bg-green-100 transition-colors"
            >
              <CheckCircle2 className="w-4 h-4 text-green-600" />
              Урок создан — открыть в редакторе
            </a>
          )}
        </div>
      )}

      {/* Generation tabs */}
      {tab !== "chat" && (
        <div className="space-y-4">

          {/* Full lesson banner */}
          {tab === "full" && (
            <div className="rounded-xl bg-violet-50 border border-violet-100 px-4 py-3 text-sm text-violet-800 space-y-1">
              <p className="font-semibold">Генерация полного урока</p>
              <p className="text-xs text-violet-600">ИИ создаст подробный контент урока (15–20 блоков), упражнения и словарные карточки за один раз. Вам останется только отредактировать.</p>
            </div>
          )}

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
                  aria-label="Урок"
                  value={lessonId}
                  onChange={(e) => onLessonChange(e.target.value)}
                  className="w-full h-10 ps-3 pe-9 bg-background border border-input rounded-lg text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {lessons.map((l) => (
                    <option key={l.id} value={l.id}>{l.titleRu}</option>
                  ))}
                </select>
                <ChevronDown className="absolute end-3 top-3 w-4 h-4 text-muted-foreground pointer-events-none" />
              </div>
            )}
          </div>

          {/* Level selector */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Уровень</label>
            <div className="relative">
              <select
                aria-label="Уровень"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="w-full h-10 ps-3 pe-9 bg-background border border-input rounded-lg text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {LEVEL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              <ChevronDown className="absolute end-3 top-3 w-4 h-4 text-muted-foreground pointer-events-none" />
            </div>
          </div>

          {/* Who writes the lesson text */}
          {(tab === "full" || tab === "content") && (
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Кто пишет текст урока</label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-muted rounded-xl">
                {([
                  { value: "claude", label: "Claude" },
                  { value: "chatgpt", label: "ChatGPT" },
                ] as const).map(({ value, label }) => (
                  <button
                    key={value}
                    type="button"
                    disabled={isPending || isGenerating || (value === "chatgpt" && !chatgptReady)}
                    onClick={() => setWriter(value)}
                    className={cn(
                      "py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed",
                      writer === value ? "lx-btn-sand" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                {chatgptReady
                  ? tab === "full" ? "Упражнения и карточки в любом случае делает Claude — по новому тексту урока" : "Текст урока будет написан заново и заменит старый"
                  : "ChatGPT пока не подключён: нужен ключ OpenAI в настройках сайта"}
              </p>
            </div>
          )}

          {/* Topic */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              {tab === "full" ? "Тема урока" :
               tab === "content" ? "Тема / запрос для генерации" :
               tab === "exercises" ? "Тема упражнений" : "Тема словаря"}
            </label>
            <textarea
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={
                tab === "full" || tab === "content"
                  ? "Например: числа на иврите 1-20, семья, дни недели, цвета"
                  : tab === "exercises"
                  ? "Например: числа от 1 до 10, приветствия, дни недели"
                  : "Например: семья, дом, еда, природа"
              }
              rows={3}
              className="w-full px-3 py-2 bg-background border border-input rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          {/* Materials from library */}
          {(tab === "full" || tab === "content") && materials.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-sm font-medium text-foreground flex items-center gap-1.5">
                  <Library className="w-3.5 h-3.5" />
                  Материалы из библиотеки
                </label>
                {selectedMaterialIds.length > 0 && (
                  <button
                    onClick={() => setSelectedMaterialIds([])}
                    className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Снять выбор
                  </button>
                )}
              </div>
              <div className="border rounded-lg bg-background overflow-y-auto max-h-44 divide-y">
                {materialGroups.map(({ folder, items }) => (
                  <div key={folder ?? "__none__"}>
                    {folder && (
                      <div className="flex items-center gap-1.5 px-3 py-1.5 bg-muted/40 sticky top-0">
                        <Folder className="w-3 h-3 text-violet-500 shrink-0" />
                        <span className="text-xs font-medium text-muted-foreground">{folder}</span>
                      </div>
                    )}
                    {items.map((m) => (
                      <label
                        key={m.id}
                        className="flex items-center gap-2.5 px-3 py-2 hover:bg-muted/30 cursor-pointer transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={selectedMaterialIds.includes(m.id)}
                          onChange={(e) => {
                            setSelectedMaterialIds(prev =>
                              e.target.checked ? [...prev, m.id] : prev.filter(id => id !== m.id)
                            )
                          }}
                          className="rounded accent-violet-600 shrink-0"
                        />
                        <span className="flex-1 text-sm truncate">{m.title}</span>
                        <span className="text-xs text-muted-foreground shrink-0">{m.type}</span>
                      </label>
                    ))}
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-1.5">
                {selectedMaterialIds.length > 0
                  ? `Выбрано ${selectedMaterialIds.length} — ИИ использует их содержимое как контекст`
                  : "Необязательно · выберите один или несколько"}
              </p>
            </div>
          )}

          {/* Count selectors */}
          {(tab === "full" || tab === "exercises") && (
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Упражнений: {exCount}
              </label>
              <input
                type="range" min={3} max={15} value={exCount} aria-label="Сколько упражнений"
                onChange={(e) => setExCount(Number(e.target.value))}
                className="w-full accent-primary"
              />
              <div className="flex justify-between text-xs text-muted-foreground mt-1">
                <span>3</span><span>15</span>
              </div>
            </div>
          )}
          {(tab === "full" || tab === "flashcards") && (
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Карточек: {fcCount}
              </label>
              <input
                type="range" min={5} max={25} value={fcCount} aria-label="Сколько карточек"
                onChange={(e) => setFcCount(Number(e.target.value))}
                className="w-full accent-primary"
              />
              <div className="flex justify-between text-xs text-muted-foreground mt-1">
                <span>5</span><span>25</span>
              </div>
            </div>
          )}

          {/* Result */}
          {result && (
            <div className={cn(
              "flex items-start gap-2.5 px-4 py-3 rounded-lg text-sm",
              result.ok
                ? "bg-green-50 text-green-800 border border-green-200"
                : "bg-red-50 text-red-800 border border-red-200"
            )}>
              {result.ok
                ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-green-600" />
                : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
              <span>{result.msg}</span>
            </div>
          )}

          {/* Full-lesson progress */}
          {isGenerating && generateStatus && (
            <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-50 border border-violet-100 text-sm text-violet-700">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>{generateStatus}</span>
            </div>
          )}

          {/* Generate button */}
          <Button
            onClick={handleGenerate}
            disabled={isPending || isGenerating || loadingLessons || !lessonId}
            className={cn(
              "w-full gap-2",
              tab === "full" && "bg-violet-600 hover:bg-violet-700 text-white"
            )}
            size="lg"
          >
            {(isPending || isGenerating) ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {isGenerating ? generateStatus || "Генерирую..." : "Генерирую..."}
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                {tab === "full" ? "Создать полный урок" :
                 tab === "content" ? "Сгенерировать контент" :
                 tab === "exercises" ? `Создать ${exCount} упражнений` :
                 `Создать ${fcCount} карточек`}
              </>
            )}
          </Button>

          <p className="text-xs text-muted-foreground text-center">
            {tab === "full"
              ? "Контент, упражнения и карточки заменят существующие в этом уроке (старые упражнения и карточки скрываются)"
              : tab === "content"
              ? "Контент будет сохранён в урок и заменит существующий"
              : tab === "exercises"
              ? "Упражнения добавятся в конец существующего списка"
              : "Карточки добавятся к словарю урока"}
          </p>
        </div>
      )}
    </div>
  )
}
