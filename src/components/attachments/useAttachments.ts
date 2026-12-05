"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { upload } from "@vercel/blob/client"
import { toast } from "sonner"
import { ATTACHMENT_MAX_BYTES, ATTACHMENTS_PER_ITEM, ATTACHMENT_TYPES, baseMime, kindOf, VOICE_MAX_SEC, type AttachmentKindName, type AttachmentView } from "@/lib/attachments"
import { getAttachmentFolder, registerAttachment } from "@/server/actions/attachments"

/** A file being added to a message or homework answer */
export interface DraftAttachment {
  localId: string
  kind: AttachmentKindName
  name: string
  status: "uploading" | "ready" | "error"
  progress: number
  /** A local copy to show before sending (photo or recording) */
  previewUrl: string | null
  durationSec: number | null
  view: AttachmentView | null
}

/** Phone photos are large: sent as a JPEG no wider than 2000 px. HEIC and GIF go as they are */
async function shrinkImage(file: File): Promise<File> {
  const type = baseMime(file.type)
  if (!["image/jpeg", "image/png", "image/webp"].includes(type) || file.size < 1_500_000) return file
  try {
    const bmp = await createImageBitmap(file)
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(bmp.width * scale)
    canvas.height = Math.round(bmp.height * scale)
    canvas.getContext("2d")?.drawImage(bmp, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85))
    if (!blob || blob.size >= file.size) return file
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" })
  } catch {
    return file
  }
}

const safeName = (name: string) => name.normalize("NFKD").replace(/[^\w.-]+/g, "_").replace(/_+/g, "_").slice(-80) || "file"

const RECORDER_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]

/**
 * Photos, files and voice recordings for one message or answer: each is uploaded at once,
 * `readyIds` go with the text when it is sent.
 */
export function useAttachments(studentId?: string) {
  const [items, setItems] = useState<DraftAttachment[]>([])
  const [recording, setRecording] = useState<{ seconds: number } | null>(null)
  const folder = useRef<string | null>(null)
  const recorder = useRef<{ rec: MediaRecorder; stream: MediaStream; chunks: Blob[]; started: number; timer: ReturnType<typeof setInterval>; keep: boolean } | null>(null)

  const patch = (localId: string, p: Partial<DraftAttachment>) => setItems((list) => list.map((i) => (i.localId === localId ? { ...i, ...p } : i)))

  const send = useCallback(async (file: File, durationSec: number | null) => {
    const localId = Math.random().toString(36).slice(2)
    const kind = kindOf(file.type)
    const previewUrl = kind === "FILE" ? null : URL.createObjectURL(file)
    setItems((list) => [...list, { localId, kind, name: file.name, status: "uploading", progress: 0, previewUrl, durationSec, view: null }])
    try {
      folder.current ??= await getAttachmentFolder(studentId ?? null)
      if (!folder.current) throw new Error("Нет доступа")
      const contentType = baseMime(file.type)
      const blob = await upload(`${folder.current}${Date.now()}-${safeName(file.name)}`, file, {
        access: "public",
        handleUploadUrl: "/api/attachments/upload",
        clientPayload: JSON.stringify({ studentId: studentId ?? null }),
        contentType,
        onUploadProgress: ({ percentage }) => patch(localId, { progress: percentage }),
      })
      const res = await registerAttachment({ url: blob.url, name: file.name, mimeType: contentType, size: file.size, durationSec, studentId: studentId ?? null })
      if (!res.success) throw new Error(res.error)
      patch(localId, { status: "ready", progress: 100, view: res.attachment })
    } catch (e) {
      patch(localId, { status: "error" })
      toast.error(`Не удалось загрузить «${file.name}»${e instanceof Error && e.message ? `: ${e.message}` : ""}`)
    }
  }, [studentId])

  const addFiles = useCallback(async (files: FileList | File[]) => {
    const list = Array.from(files)
    if (items.length + list.length > ATTACHMENTS_PER_ITEM) toast.error(`Не больше ${ATTACHMENTS_PER_ITEM} файлов за раз`)
    for (const raw of list.slice(0, Math.max(0, ATTACHMENTS_PER_ITEM - items.length))) {
      const type = baseMime(raw.type)
      if (!ATTACHMENT_TYPES.includes(type)) {
        toast.error(`«${raw.name}»: можно фото, PDF, Word или аудио`)
        continue
      }
      const file = type.startsWith("image/") ? await shrinkImage(raw) : raw
      if (file.size > ATTACHMENT_MAX_BYTES) {
        toast.error(`«${raw.name}» больше 25 МБ`)
        continue
      }
      void send(file, null)
    }
  }, [items.length, send])

  const stopRecording = useCallback((keep: boolean) => {
    const r = recorder.current
    if (!r) return
    r.keep = keep
    clearInterval(r.timer)
    if (r.rec.state !== "inactive") r.rec.stop()
  }, [])

  const startRecording = useCallback(async () => {
    if (recorder.current) return
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      toast.error("Этот браузер не умеет записывать голос. Запишите голосовое в телефоне и прикрепите файлом.")
      return
    }
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      toast.error("Нет доступа к микрофону. Разрешите его в настройках браузера.")
      return
    }
    const mimeType = RECORDER_TYPES.find((t) => MediaRecorder.isTypeSupported(t))
    const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
    const chunks: Blob[] = []
    const started = Date.now()
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
    rec.onstop = () => {
      const r = recorder.current
      recorder.current = null
      stream.getTracks().forEach((t) => t.stop())
      setRecording(null)
      if (!r?.keep || !chunks.length) return
      const type = baseMime(rec.mimeType || mimeType || "audio/webm")
      const seconds = Math.max(1, Math.round((Date.now() - started) / 1000))
      const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm"
      void send(new File(chunks, `voice-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.${ext}`, { type }), seconds)
    }
    const timer = setInterval(() => {
      const seconds = Math.round((Date.now() - started) / 1000)
      setRecording({ seconds })
      if (seconds >= VOICE_MAX_SEC) stopRecording(true)
    }, 500)
    recorder.current = { rec, stream, chunks, started, timer, keep: true }
    rec.start(1000)
    setRecording({ seconds: 0 })
  }, [send, stopRecording])

  // Leaving the page: the microphone is let go
  useEffect(() => () => {
    const r = recorder.current
    if (r) {
      clearInterval(r.timer)
      r.keep = false
      if (r.rec.state !== "inactive") r.rec.stop()
      r.stream.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const remove = useCallback((localId: string) => {
    setItems((list) => {
      const it = list.find((i) => i.localId === localId)
      if (it?.previewUrl) URL.revokeObjectURL(it.previewUrl)
      return list.filter((i) => i.localId !== localId)
    })
  }, [])

  const clear = useCallback(() => {
    setItems((list) => {
      list.forEach((i) => i.previewUrl && URL.revokeObjectURL(i.previewUrl))
      return []
    })
  }, [])

  return {
    items,
    readyIds: items.filter((i) => i.status === "ready" && i.view).map((i) => i.view!.id),
    uploading: items.some((i) => i.status === "uploading"),
    recording,
    addFiles, startRecording, stopRecording, remove, clear,
  }
}

export type AttachmentsDraft = ReturnType<typeof useAttachments>
