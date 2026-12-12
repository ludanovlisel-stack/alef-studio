"use client"

import { useRef, useState } from "react"
import { Upload, X, FileText, Image, Music, Video, File } from "lucide-react"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

const ACCEPT = ".pdf,.docx,.txt,.jpg,.jpeg,.png,.gif,.webp,.mp3,.wav,.ogg,.mp4,.webm"
const MAX_SIZE_MB = 4

function FileIcon({ mime }: { mime: string }) {
  if (mime.startsWith("image/")) return <Image className="h-5 w-5" />
  if (mime.startsWith("audio/")) return <Music className="h-5 w-5" />
  if (mime.startsWith("video/")) return <Video className="h-5 w-5" />
  if (mime === "application/pdf") return <FileText className="h-5 w-5 text-red-500" />
  return <File className="h-5 w-5" />
}

export function MaterialUpload({ onUploaded }: { onUploaded?: (id: string) => void }) {
  const [dragging, setDragging] = useState(false)
  const [files, setFiles] = useState<{ file: File; progress: number; id?: string; error?: string }[]>([])
  const inputRef = useRef<HTMLInputElement>(null)
  const router = useRouter()

  function addFiles(incoming: FileList | null) {
    if (!incoming) return
    const toAdd = Array.from(incoming).filter((f) => {
      if (f.size > MAX_SIZE_MB * 1024 * 1024) {
        toast.error(`${f.name} превышает ${MAX_SIZE_MB} МБ`)
        return false
      }
      return true
    })
    setFiles((prev) => [...prev, ...toAdd.map((file) => ({ file, progress: 0 }))])
    toAdd.forEach(uploadFile)
  }

  async function uploadFile(file: File) {
    const form = new FormData()
    form.append("file", file)

    try {
      const res = await fetch("/api/materials/upload", { method: "POST", body: form })
      if (!res.ok) throw new Error("Ошибка загрузки")
      const { id } = await res.json()
      setFiles((prev) =>
        prev.map((f) => (f.file === file ? { ...f, progress: 100, id } : f))
      )
      toast.success(`${file.name} загружен`)
      onUploaded?.(id)
      router.refresh()
    } catch (e) {
      setFiles((prev) =>
        prev.map((f) => (f.file === file ? { ...f, error: "Ошибка загрузки" } : f))
      )
      toast.error(`${file.name}: ошибка загрузки`)
    }
  }

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files) }}
        onClick={() => inputRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors
          ${dragging ? "border-primary bg-primary/5" : "border-muted-foreground/30 hover:border-primary/50 hover:bg-muted/30"}`}
      >
        <Upload className="mx-auto h-10 w-10 text-muted-foreground mb-3" />
        <p className="font-medium">Перетащите файлы или нажмите для выбора</p>
        <p className="text-sm text-muted-foreground mt-1">PDF, DOCX, изображения, аудио, видео — до {MAX_SIZE_MB} МБ</p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => addFiles(e.target.files)}
        />
      </div>

      {files.length > 0 && (
        <ul className="space-y-2">
          {files.map(({ file, progress, id, error }, i) => (
            <li key={i} className="flex items-center gap-3 rounded-lg border p-3 text-sm">
              <FileIcon mime={file.type} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{file.name}</span>
                  <span className="shrink-0 text-muted-foreground">
                    {(file.size / 1024 / 1024).toFixed(1)} МБ
                  </span>
                </div>
                {error ? (
                  <p className="text-destructive text-xs mt-1">{error}</p>
                ) : progress === 100 ? (
                  <p className="text-green-600 text-xs mt-1">✓ Загружен</p>
                ) : (
                  <div className="mt-1.5 h-1.5 rounded-full bg-muted overflow-hidden">
                    <div className="h-full bg-primary animate-pulse rounded-full" style={{ width: "60%" }} />
                  </div>
                )}
              </div>
              <button aria-label="Убрать файл"
                onClick={(e) => { e.stopPropagation(); setFiles((prev) => prev.filter((_, j) => j !== i)) }}
                className="text-muted-foreground hover:text-destructive"
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
