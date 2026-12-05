"use client"

import { useRef } from "react"
import { AlertCircle, FileText, Loader2, Mic, Paperclip, Square, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { attachmentUrl, formatDuration, formatSize, type AttachmentView } from "@/lib/attachments"
import type { AttachmentsDraft } from "./useAttachments"

type Tone = "dark" | "light"

/** 📎 and 🎤 buttons: add a photo or file, record a voice message */
export function AttachButtons({ draft, tone = "dark", className }: { draft: AttachmentsDraft; tone?: Tone; className?: string }) {
  const input = useRef<HTMLInputElement>(null)
  const btn = cn(
    "flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-40",
    tone === "dark" ? "text-lx-cream hover:bg-[rgba(246,230,204,0.12)] hover:text-lx-text" : "text-muted-foreground hover:bg-muted hover:text-foreground",
  )
  return (
    <div className={cn("flex items-center", className)}>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept="image/*,audio/*,application/pdf,.doc,.docx,.txt"
        onChange={(e) => {
          if (e.target.files?.length) void draft.addFiles(e.target.files)
          e.target.value = ""
        }}
      />
      <button type="button" className={btn} onClick={() => input.current?.click()} disabled={!!draft.recording} aria-label="Прикрепить фото или файл" title="Прикрепить фото или файл">
        <Paperclip className="h-[18px] w-[18px]" />
      </button>
      <button type="button" className={btn} onClick={() => void draft.startRecording()} disabled={!!draft.recording} aria-label="Записать голосовое" title="Записать голосовое">
        <Mic className="h-[18px] w-[18px]" />
      </button>
    </div>
  )
}

/** What is being added: the recording in progress and the uploaded files, each removable */
export function AttachTray({ draft, tone = "dark", className }: { draft: AttachmentsDraft; tone?: Tone; className?: string }) {
  if (!draft.recording && !draft.items.length) return null
  const chip = tone === "dark"
    ? "border-[rgba(246,230,204,0.22)] bg-[rgba(4,31,36,0.6)] text-lx-text"
    : "border-border bg-muted/50 text-foreground"
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {draft.recording && (
        <div className={cn("flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm", chip)}>
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
          <span className="tabular-nums">Запись {formatDuration(draft.recording.seconds)}</span>
          <button type="button" onClick={() => draft.stopRecording(true)} className="ms-1 inline-flex items-center gap-1 rounded-full bg-red-500/90 px-2.5 py-0.5 text-xs font-semibold text-white hover:bg-red-500">
            <Square className="h-3 w-3 fill-current" /> Готово
          </button>
          <button type="button" onClick={() => draft.stopRecording(false)} aria-label="Отменить запись" className="opacity-70 hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {draft.items.map((i) => (
        <div key={i.localId} className={cn("relative flex max-w-full items-center gap-2 rounded-xl border p-1.5 pe-8 text-xs", chip, i.status === "error" && "border-red-400/60")}>
          {i.kind === "IMAGE" && i.previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={i.previewUrl} alt="" className="h-12 w-12 rounded-lg object-cover" />
          ) : i.kind === "AUDIO" && i.previewUrl ? (
            <audio src={i.previewUrl} controls preload="metadata" className="h-9 w-56 max-w-full" />
          ) : (
            <span className="flex items-center gap-1.5 px-1"><FileText className="h-4 w-4 shrink-0" /><span className="max-w-[160px] truncate">{i.name}</span></span>
          )}
          {i.status === "uploading" && (
            <span className="flex items-center gap-1 opacity-80"><Loader2 className="h-3.5 w-3.5 animate-spin" />{Math.round(i.progress)}%</span>
          )}
          {i.status === "error" && <span className="flex items-center gap-1 text-red-400"><AlertCircle className="h-3.5 w-3.5" /> не загрузилось</span>}
          <button type="button" onClick={() => draft.remove(i.localId)} aria-label="Убрать" className="absolute end-1.5 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  )
}

/** Sent attachments: photos as pictures, recordings with a player, files as links */
export function AttachmentList({ items, className }: { items: AttachmentView[]; tone?: Tone; className?: string }) {
  if (!items.length) return null
  const images = items.filter((a) => a.kind === "IMAGE")
  const others = items.filter((a) => a.kind !== "IMAGE")
  // Tinted with the text colour around it: fits a light chat bubble and a dark card alike
  const fileCls = "border-current/20 bg-current/5 text-inherit hover:bg-current/10"
  return (
    <div className={cn("space-y-2", className)}>
      {images.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {images.map((a) => (
            <a key={a.id} href={attachmentUrl(a.id)} target="_blank" rel="noopener noreferrer" title="Открыть фото целиком">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={attachmentUrl(a.id)} alt={a.name} loading="lazy" className="h-32 max-w-[220px] rounded-xl border border-black/10 object-cover" />
            </a>
          ))}
        </div>
      )}
      {others.map((a) =>
        a.kind === "AUDIO" ? (
          <div key={a.id} className="flex flex-col gap-0.5">
            <audio src={attachmentUrl(a.id)} controls preload="none" className="h-10 w-72 max-w-full" />
            {a.durationSec ? <span className="text-[11px] opacity-70">🎤 Голосовое · {formatDuration(a.durationSec)}</span> : null}
          </div>
        ) : (
          <a key={a.id} href={attachmentUrl(a.id)} target="_blank" rel="noopener noreferrer"
            className={cn("flex max-w-full items-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors", fileCls)}>
            <FileText className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{a.name}</span>
            <span className="shrink-0 text-xs opacity-70">{formatSize(a.size)}</span>
          </a>
        ),
      )}
    </div>
  )
}
