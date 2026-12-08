"use client"

import { useState, useEffect } from "react"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import {
  Folder, FileText, Image as ImageIcon, Music, Video, File,
  ChevronRight, Download, Loader2, ArrowLeft
} from "lucide-react"

type DriveFile = {
  id: string
  name: string
  mimeType: string
  size?: string
  modifiedTime?: string
}

const MIME_FOLDER = "application/vnd.google-apps.folder"
const IMPORTABLE = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "image/jpeg", "image/png", "image/gif", "image/webp",
  "audio/mpeg", "audio/wav",
  "video/mp4",
  "application/vnd.google-apps.document",
  "application/vnd.google-apps.spreadsheet",
  "application/vnd.google-apps.presentation",
])

function FileIcon({ mime }: { mime: string }) {
  if (mime === MIME_FOLDER) return <Folder className="h-4 w-4 text-yellow-500" />
  if (mime.startsWith("image/")) return <ImageIcon className="h-4 w-4 text-green-500" />
  if (mime.startsWith("audio/")) return <Music className="h-4 w-4 text-purple-500" />
  if (mime.startsWith("video/")) return <Video className="h-4 w-4 text-orange-500" />
  if (mime === "application/pdf") return <FileText className="h-4 w-4 text-red-500" />
  if (mime.includes("document") || mime.includes("word")) return <FileText className="h-4 w-4 text-blue-500" />
  return <File className="h-4 w-4 text-muted-foreground" />
}

function formatSize(bytes?: string) {
  if (!bytes) return ""
  const n = parseInt(bytes)
  if (n < 1024) return `${n} Б`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} КБ`
  return `${(n / 1024 / 1024).toFixed(1)} МБ`
}

export function DriveFileBrowser() {
  const router = useRouter()
  const [stack, setStack] = useState<{ id: string; name: string }[]>([{ id: "root", name: "Мой Drive" }])
  const [files, setFiles] = useState<DriveFile[]>([])
  const [loading, setLoading] = useState(false)
  const [importing, setImporting] = useState<string | null>(null)
  const [nextPageToken, setNextPageToken] = useState<string | null>(null)

  const currentFolder = stack[stack.length - 1]

  async function loadFiles(folderId: string, pageToken?: string) {
    setLoading(true)
    try {
      const params = new URLSearchParams({ folderId })
      if (pageToken) params.set("pageToken", pageToken)
      const res = await fetch(`/api/drive/files?${params}`)
      if (!res.ok) throw new Error("Ошибка загрузки")
      const data = await res.json()
      if (pageToken) {
        setFiles((prev) => [...prev, ...data.files])
      } else {
        setFiles(data.files ?? [])
      }
      setNextPageToken(data.nextPageToken ?? null)
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadFiles(currentFolder.id)
  }, [currentFolder.id])

  function openFolder(file: DriveFile) {
    setStack((prev) => [...prev, { id: file.id, name: file.name }])
  }

  function goBack() {
    if (stack.length <= 1) return
    setStack((prev) => prev.slice(0, -1))
  }

  function goTo(index: number) {
    setStack((prev) => prev.slice(0, index + 1))
  }

  async function importFile(file: DriveFile) {
    setImporting(file.id)
    try {
      const res = await fetch("/api/drive/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileId: file.id, fileName: file.name, mimeType: file.mimeType }),
      })
      if (res.status === 409) {
        toast.info(`${file.name} уже импортирован`)
        return
      }
      if (!res.ok) throw new Error("Ошибка импорта")
      const { materialId } = await res.json()
      toast.success(`${file.name} импортирован`)
      router.push(`/teacher/materials/${materialId}`)
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setImporting(null)
    }
  }

  return (
    <div className="rounded-xl border bg-card overflow-hidden">
      {/* Breadcrumbs */}
      <div className="flex items-center gap-1 px-4 py-2.5 border-b text-sm bg-muted/30 overflow-x-auto">
        {stack.map((crumb, i) => (
          <span key={crumb.id} className="flex items-center gap-1 shrink-0">
            {i > 0 && <ChevronRight className="h-3 w-3 text-muted-foreground rtl:-scale-x-100" />}
            <button
              onClick={() => goTo(i)}
              className={i === stack.length - 1 ? "font-medium" : "text-muted-foreground hover:text-foreground"}
            >
              {crumb.name}
            </button>
          </span>
        ))}
      </div>

      {/* File list */}
      <div className="divide-y max-h-96 overflow-y-auto">
        {stack.length > 1 && (
          <button onClick={goBack} className="w-full flex items-center gap-3 px-4 py-3 hover:bg-muted/30 text-sm text-muted-foreground">
            <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" /> Назад
          </button>
        )}
        {loading && files.length === 0 && (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        )}
        {!loading && files.length === 0 && (
          <div className="py-10 text-center text-muted-foreground text-sm">Папка пуста</div>
        )}
        {files.map((file) => (
          <div key={file.id} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/20 group">
            <FileIcon mime={file.mimeType} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{file.name}</p>
              {file.size && <p className="text-xs text-muted-foreground">{formatSize(file.size)}</p>}
            </div>
            {file.mimeType === MIME_FOLDER ? (
              <button
                onClick={() => openFolder(file)}
                className="text-xs text-muted-foreground hover:text-foreground px-2 py-1 rounded"
              >
                Открыть
              </button>
            ) : IMPORTABLE.has(file.mimeType) ? (
              <button
                onClick={() => importFile(file)}
                disabled={importing === file.id}
                className="flex items-center gap-1 text-xs bg-primary/10 text-primary hover:bg-primary/20 px-3 py-1 rounded-lg disabled:opacity-50"
              >
                {importing === file.id ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Download className="h-3 w-3" />
                )}
                Импорт
              </button>
            ) : (
              <span className="text-xs text-muted-foreground">Не поддерживается</span>
            )}
          </div>
        ))}
        {nextPageToken && (
          <button
            onClick={() => loadFiles(currentFolder.id, nextPageToken)}
            disabled={loading}
            className="w-full py-3 text-sm text-muted-foreground hover:text-foreground"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin mx-auto" /> : "Загрузить ещё"}
          </button>
        )}
      </div>
    </div>
  )
}
