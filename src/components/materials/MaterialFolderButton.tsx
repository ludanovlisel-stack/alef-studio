"use client"

import { useState, useTransition, useRef, useEffect } from "react"
import { useRouter } from "next/navigation"
import { setMaterialFolder } from "@/server/actions/materials"
import { toast } from "sonner"
import { Folder, FolderPlus, X, Check, Loader2 } from "lucide-react"

interface Props {
  materialId: string
  currentFolder: string | null
  allFolders: string[]
}

export function MaterialFolderButton({ materialId, currentFolder, allFolders }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState("")
  const [isPending, startTransition] = useTransition()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", onClickOutside)
    return () => document.removeEventListener("mousedown", onClickOutside)
  }, [open])

  function assign(folder: string | null) {
    startTransition(async () => {
      try {
        await setMaterialFolder(materialId, folder)
        router.refresh()
        setOpen(false)
        setInput("")
      } catch {
        toast.error("Ошибка при сохранении")
      }
    })
  }

  const filtered = allFolders.filter(
    (f) => f !== currentFolder && f.toLowerCase().includes(input.toLowerCase())
  )

  return (
    <div className="relative shrink-0" ref={ref} onClick={(e) => e.preventDefault()}>
      <button
        onClick={() => setOpen((v) => !v)}
        title={currentFolder ? `Папка: ${currentFolder}` : "Добавить в папку"}
        className={`flex items-center gap-1 text-xs px-2 py-1 rounded-lg border transition-colors ${
          currentFolder
            ? "border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100"
            : "border-dashed border-muted-foreground/40 text-muted-foreground hover:border-violet-300 hover:text-violet-600 hover:bg-violet-50/50"
        }`}
      >
        {isPending ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : currentFolder ? (
          <Folder className="w-3.5 h-3.5" />
        ) : (
          <FolderPlus className="w-3.5 h-3.5" />
        )}
        {currentFolder ? (
          <span className="max-w-[80px] truncate hidden sm:inline">{currentFolder}</span>
        ) : (
          <span className="hidden sm:inline">В папку</span>
        )}
      </button>

      {open && (
        <div className="absolute end-0 top-full mt-1 z-50 w-52 bg-white border rounded-xl shadow-lg p-2 space-y-1">
          {/* Existing folders */}
          {allFolders.length > 0 && (
            <div className="space-y-0.5 max-h-36 overflow-y-auto">
              {filtered.map((f) => (
                <button
                  key={f}
                  onClick={() => assign(f)}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm text-start hover:bg-muted transition-colors"
                >
                  <Folder className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                  <span className="truncate">{f}</span>
                </button>
              ))}
              {currentFolder && (
                <button
                  onClick={() => assign(null)}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm text-start hover:bg-red-50 text-red-600 transition-colors"
                >
                  <X className="w-3.5 h-3.5 shrink-0" />
                  Убрать из папки
                </button>
              )}
            </div>
          )}

          {/* New folder input */}
          <div className="flex gap-1 pt-1 border-t">
            <input
              autoFocus
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && input.trim()) assign(input.trim())
                if (e.key === "Escape") setOpen(false)
              }}
              placeholder="Новая папка…"
              className="flex-1 px-2 py-1 text-xs rounded-lg border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            <button aria-label="Сохранить папку"
              onClick={() => input.trim() && assign(input.trim())}
              disabled={!input.trim()}
              className="p-1.5 rounded-lg bg-primary text-primary-foreground disabled:opacity-40 hover:bg-primary/90 transition-colors"
            >
              <Check className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
