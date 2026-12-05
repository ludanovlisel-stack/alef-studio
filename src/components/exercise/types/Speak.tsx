"use client"

import { useEffect, useRef, useState } from "react"
import { Loader2, Mic, Square, RotateCcw } from "lucide-react"
import type { SpeakAnswer, SpeakContent } from "@/types/exercise"
import { compareSpoken } from "@/lib/speech-check"
import { toWav16k } from "@/lib/wav"
import { cn } from "@/lib/utils"

interface Props {
  content: SpeakContent
  correctAnswer: SpeakAnswer
  onAnswer: (answer: unknown) => void
  showResult?: boolean
  disabled?: boolean
}

type Engine = "loading" | "server" | "browser" | "none"

const MAX_SECONDS = 20
const MIME_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus", "audio/ogg"]

/* eslint-disable @typescript-eslint/no-explicit-any -- the Web Speech API has no TypeScript types */
function browserRecognition(): any {
  if (typeof window === "undefined") return null
  const w = window as any
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

const HEBREW = /[א-ת]/

// Browsers name Hebrew differently: Chrome's recogniser may answer in the interface language to "he-IL"
// and understand the old Google code "iw-IL". The code that gave Hebrew is remembered on this device.
const LANGS = ["he-IL", "iw-IL", "he"]
const LANG_KEY = "lx-speech-lang"
function speechLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY)
    if (saved && LANGS.includes(saved)) return saved
  } catch { /* storage off */ }
  return LANGS[0]
}
function rememberLang(lang: string) {
  try { localStorage.setItem(LANG_KEY, lang) } catch { /* storage off */ }
}
function nextLang(lang: string) {
  rememberLang(LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length])
}

const extension = (type: string) => (type.includes("mp4") ? "mp4" : type.includes("ogg") ? "ogg" : type.includes("wav") ? "wav" : "webm")

/**
 * Say a phrase aloud. The recording is turned into text (by the site's speech service, or by the browser
 * when the site has none) and each word of the phrase is marked as heard or not. Any number of tries.
 */
export default function Speak({ content, correctAnswer, onAnswer, showResult, disabled }: Props) {
  const phrase = correctAnswer.phrase || content.phrase
  const [engine, setEngine] = useState<Engine>("loading")
  const [phase, setPhase] = useState<"idle" | "recording" | "working">("idle")
  const [seconds, setSeconds] = useState(0)
  const [heard, setHeard] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const recorder = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const recognition = useRef<any>(null)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    let alive = true
    const local = browserRecognition() ? "browser" : "none"
    fetch("/api/practice/transcribe")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (alive) setEngine(d?.server ? "server" : local) })
      .catch(() => { if (alive) setEngine(local) })
    return () => {
      alive = false
      if (timer.current) clearInterval(timer.current)
      stream.current?.getTracks().forEach((t) => t.stop())
      try { recognition.current?.abort() } catch { /* already stopped */ }
    }
  }, [])

  const locked = disabled || !!showResult || engine === "loading" || engine === "none"
  const result = heard ? compareSpoken(phrase, heard) : null

  function startClock() {
    setSeconds(0)
    if (timer.current) clearInterval(timer.current)
    timer.current = setInterval(() => setSeconds((s) => s + 1), 1000)
  }
  function stopClock() {
    if (timer.current) clearInterval(timer.current)
    timer.current = null
  }

  function takeHeard(text: string) {
    const t = text.trim()
    if (!t) {
      setError("Ничего не распознано — попробуйте сказать ещё раз, чуть громче")
      return
    }
    setHeard(t)
    onAnswer({ heard: t })
  }

  async function start() {
    if (locked || phase !== "idle") return
    setError(null)
    if (engine === "browser") return startBrowser()

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      if (browserRecognition()) { setEngine("browser"); return startBrowser() }
      setError("Этот браузер не умеет записывать звук — откройте сайт в Chrome или Safari")
      return
    }
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.current = media
      const mimeType = MIME_TYPES.find((t) => MediaRecorder.isTypeSupported(t))
      const rec = new MediaRecorder(media, mimeType ? { mimeType } : undefined)
      const chunks: Blob[] = []
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
      rec.onstop = () => {
        stopClock()
        media.getTracks().forEach((t) => t.stop())
        const blob = new Blob(chunks, { type: rec.mimeType || mimeType || "audio/webm" })
        void send(blob)
      }
      recorder.current = rec
      rec.start()
      setPhase("recording")
      startClock()
    } catch {
      setError("Нет доступа к микрофону. Разрешите его в настройках браузера (значок слева от адреса сайта) и попробуйте снова")
    }
  }

  async function send(blob: Blob) {
    if (blob.size < 1000) {
      setPhase("idle")
      setError("Запись получилась пустой — нажмите «Записать» и скажите фразу")
      return
    }
    setPhase("working")
    // A plain WAV for the speech service; the original recording if the browser cannot convert it
    const wav = await toWav16k(blob)
    if (wav && wav.seconds < 0.4) {
      setPhase("idle")
      setError("Запись слишком короткая — нажмите «Записать», скажите фразу и только потом «Стоп»")
      return
    }
    const upload = wav?.blob ?? blob
    try {
      const form = new FormData()
      form.append("audio", upload, `speech.${extension(upload.type)}`)
      const res = await fetch("/api/practice/transcribe", { method: "POST", body: form })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.notHebrew) {
        setError(`Не получилось разобрать слова на иврите (услышано: «${String(data.text ?? "")}»). Скажите фразу ещё раз — чётко и чуть медленнее`)
      } else if (res.ok) takeHeard(String(data.text ?? ""))
      else if (data.fallback && browserRecognition()) {
        setEngine("browser")
        setError("Нажмите «Записать» ещё раз и скажите фразу")
      } else setError(data.error ?? "Не удалось проверить запись — попробуйте ещё раз")
    } catch {
      setError("Нет связи с сайтом — проверьте интернет и попробуйте ещё раз")
    }
    setPhase("idle")
  }

  function startBrowser() {
    const SR = browserRecognition()
    if (!SR) {
      setEngine("none")
      return
    }
    const lang = speechLang()
    const rec = new SR()
    rec.lang = lang
    rec.continuous = false
    rec.interimResults = false
    rec.maxAlternatives = 5
    rec.onresult = (e: any) => {
      const alternatives: string[] = Array.from(e.results?.[0] ?? [], (a: any) => String(a?.transcript ?? "").trim()).filter(Boolean)
      // The most confident variant written in Hebrew letters
      const hebrew = alternatives.find((t) => HEBREW.test(t))
      if (hebrew) {
        rememberLang(lang)
        takeHeard(hebrew)
      } else if (alternatives.length) {
        // The browser took the speech for another language: next time ask it with the other Hebrew code
        nextLang(lang)
        setError(`Браузер услышал речь не на иврите («${alternatives[0]}»). Скажите фразу ещё раз`)
      } else takeHeard("")
    }
    rec.onerror = (e: any) => {
      const code = String(e?.error ?? "")
      if (code === "language-not-supported" || code === "bad-grammar") {
        nextLang(lang)
        setError("Нажмите «Записать» ещё раз и скажите фразу")
        return
      }
      setError(
        code === "not-allowed" || code === "service-not-allowed"
          ? "Нет доступа к микрофону. Разрешите его в настройках браузера и попробуйте снова"
          : code === "no-speech"
          ? "Ничего не услышала — скажите фразу чуть громче"
          : code === "network"
          ? "Нет связи с распознаванием речи — проверьте интернет"
          : code === "aborted"
          ? null
          : "Не получилось распознать — попробуйте ещё раз",
      )
    }
    rec.onend = () => {
      stopClock()
      setPhase("idle")
    }
    recognition.current = rec
    try {
      rec.start()
      setPhase("recording")
      startClock()
    } catch {
      setError("Не получилось включить микрофон — попробуйте ещё раз")
    }
  }

  function stop() {
    if (engine === "browser") recognition.current?.stop()
    else if (recorder.current?.state === "recording") recorder.current.stop()
  }

  // A recording stops by itself after MAX_SECONDS
  useEffect(() => {
    if (phase === "recording" && seconds >= MAX_SECONDS) stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, seconds])

  return (
    <div className="space-y-4">
      <p className="text-sm text-lx-cream/85">Нажмите «Записать», скажите фразу вслух и нажмите «Стоп».</p>

      <div className="rounded-2xl border border-[rgba(246,230,204,0.14)] bg-[rgba(4,31,36,0.35)] px-4 py-5 text-center">
        <p dir="rtl" lang="he" className="font-hebrew text-[28px] leading-[1.6] text-lx-text sm:text-[32px]">
          {(result?.words ?? phrase.split(/\s+/).map((text) => ({ text, ok: null as boolean | null }))).map((w, i) => (
            <span key={i}>
              <span
                className={cn(
                  "rounded-md px-0.5 transition-colors",
                  w.ok === true && "text-lx-glow",
                  w.ok === false && "text-lx-coral underline decoration-wavy decoration-1 underline-offset-[6px]",
                )}
              >
                {w.text}
              </span>{" "}
            </span>
          ))}
        </p>
        {content.ru && <p className="mt-1 text-sm text-lx-muted">{content.ru}</p>}
      </div>

      {engine === "none" ? (
        <p className="text-sm text-lx-coral">
          В этом браузере проверка голоса не работает. Откройте сайт в Chrome (на компьютере или Android) или в Safari на iPhone.
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          {phase === "recording" ? (
            <button
              type="button"
              onClick={stop}
              className="inline-flex h-12 items-center gap-2 rounded-full border border-[rgba(216,148,137,0.7)] bg-[rgba(216,148,137,0.18)] px-5 text-[15px] font-semibold text-lx-text"
            >
              <Square className="h-4 w-4 fill-current text-lx-coral" aria-hidden="true" />
              Стоп
              <span className="tabular-nums text-lx-muted">0:{String(seconds).padStart(2, "0")}</span>
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-lx-coral" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={start}
              disabled={locked || phase === "working"}
              className="inline-flex h-12 items-center gap-2 rounded-full border border-[rgba(223,189,145,0.55)] bg-[rgba(223,189,145,0.12)] px-5 text-[15px] font-semibold text-lx-text transition-colors hover:bg-[rgba(223,189,145,0.2)] disabled:opacity-50"
            >
              {phase === "working" || engine === "loading" ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : heard ? (
                <RotateCcw className="h-5 w-5 text-lx-sand" aria-hidden="true" />
              ) : (
                <Mic className="h-5 w-5 text-lx-sand" aria-hidden="true" />
              )}
              {phase === "working" ? "Проверяю…" : heard ? "Записать ещё раз" : "Записать"}
            </button>
          )}
        </div>
      )}

      {error && <p role="alert" className="text-sm text-lx-coral">{error}</p>}

      {result && (
        <div className="space-y-1 text-sm" aria-live="polite">
          <p className="text-lx-text">
            Узнано слов: <strong>{result.right} из {result.total}</strong>
          </p>
          <p className="text-lx-muted">
            Распознано: «<span dir="rtl" lang="he">{heard}</span>»
          </p>
          {result.right < result.total && !showResult && (
            <p className="text-lx-muted">Красным отмечены слова, которые программа не узнала. Можно записать ещё раз.</p>
          )}
        </div>
      )}
    </div>
  )
}
