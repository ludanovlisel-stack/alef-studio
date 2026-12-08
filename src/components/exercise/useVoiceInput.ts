"use client"

import { useEffect, useRef, useState } from "react"
import { toWav16k } from "@/lib/wav"

// Speech in, Hebrew text out: the site's speech service (OpenAI) when it has one, otherwise the browser's own
// recogniser. Shared by «Произношение» and the spoken dialogue.

export type VoiceEngine = "loading" | "server" | "browser" | "none"

export const MAX_SECONDS = 20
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

/** Recording and recognition; onHeard gets the recognised Hebrew text of each try */
export function useVoiceInput(onHeard: (text: string) => void) {
  const [engine, setEngine] = useState<VoiceEngine>("loading")
  const [phase, setPhase] = useState<"idle" | "recording" | "working">("idle")
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const recorder = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const recognition = useRef<any>(null)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const heardRef = useRef(onHeard)
  heardRef.current = onHeard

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
    heardRef.current(t)
  }

  async function start() {
    if (engine === "loading" || engine === "none" || phase !== "idle") return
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

  return { engine, phase, seconds, error, setError, start, stop }
}
