"use client"

import { useState, useTransition, KeyboardEvent } from "react"
import { useRouter } from "next/navigation"
import { updateMaterial, deleteMaterial } from "@/server/actions/materials"
import { toast } from "sonner"
import { getLevelLabel } from "@/lib/utils"
import {
  FileText, Music, Video, Image, ExternalLink,
  X, Plus, Trash2, Save, Globe, Lock, Folder
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { HebrewLevel } from "@prisma/client"

interface Material {
  id: string
  title: string
  type: string
  mimeType: string | null
  storageUrl: string | null
  folder: string | null
  level: HebrewLevel | null
  levels: HebrewLevel[]
  topics: string[]
  tags: string[]
  isPublic: boolean
  status: string
  originalName: string | null
  fileSize: number | null
}

const LEVELS: HebrewLevel[] = ["ZERO", "ALEF", "ALEF_PLUS", "BET", "GIMEL", "DALET", "HE"]

function FilePreview({ material }: { material: Material }) {
  if (!material.storageUrl) return null

  const url = material.storageUrl
  const type = material.type

  if (type === "IMAGE" || material.mimeType?.startsWith("image/")) {
    return (
      <div className="rounded-xl overflow-hidden border bg-muted/30 max-h-72 flex items-center justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={material.title} className="max-h-72 max-w-full object-contain" />
      </div>
    )
  }

  if (type === "AUDIO" || material.mimeType?.startsWith("audio/")) {
    return (
      <div className="bg-card border rounded-xl p-4 flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
          <Music className="w-5 h-5 text-purple-600 dark:text-purple-400" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">{material.originalName ?? material.title}</p>
          <audio controls src={url} className="mt-2 w-full max-w-xs h-8" />
        </div>
      </div>
    )
  }

  if (type === "VIDEO" || material.mimeType?.startsWith("video/")) {
    return (
      <div className="rounded-xl overflow-hidden border bg-black">
        <video controls src={url} className="w-full max-h-64" />
      </div>
    )
  }

  if (type === "PDF") {
    return (
      <div className="rounded-xl overflow-hidden border space-y-0">
        <div style={{ height: "60vh" }}>
          <iframe src={url} className="w-full h-full" title={material.title} />
        </div>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 px-4 py-2.5 text-xs text-muted-foreground hover:text-foreground border-t transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Открыть в новой вкладке
        </a>
      </div>
    )
  }

  if (
    type === "DOCX" ||
    material.mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const viewerUrl = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`
    return (
      <div className="rounded-xl overflow-hidden border">
        <div style={{ height: "60vh" }}>
          <iframe src={viewerUrl} className="w-full h-full" title={material.title} />
        </div>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 px-4 py-2.5 text-xs text-muted-foreground hover:text-foreground border-t transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Скачать оригинал
        </a>
      </div>
    )
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-3 p-4 bg-card border rounded-xl hover:border-primary/40 transition-colors group"
    >
      <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
        <FileText className="w-5 h-5 text-muted-foreground" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{material.originalName ?? material.title}</p>
        <p className="text-xs text-muted-foreground">Открыть</p>
      </div>
      <ExternalLink className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
    </a>
  )
}

export function MaterialEditForm({ material, allFolders = [] }: { material: Material; allFolders?: string[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [title, setTitle] = useState(material.title)
  const [folder, setFolder] = useState(material.folder ?? "")
  const [level, setLevel] = useState<HebrewLevel | "">(material.level ?? "")
  const [isPublic, setIsPublic] = useState(material.isPublic)
  const [topics, setTopics] = useState<string[]>(material.topics)
  const [tags, setTags] = useState<string[]>(material.tags)
  const [topicInput, setTopicInput] = useState("")
  const [tagInput, setTagInput] = useState("")
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  function addTopic() {
    const v = topicInput.trim()
    if (v && !topics.includes(v)) setTopics((p) => [...p, v])
    setTopicInput("")
  }

  function addTag() {
    const v = tagInput.trim()
    if (v && !tags.includes(v)) setTags((p) => [...p, v])
    setTagInput("")
  }

  function handleTopicKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTopic() }
  }

  function handleTagKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag() }
  }

  function save() {
    startTransition(async () => {
      try {
        await updateMaterial({
          id: material.id,
          title,
          folder: folder.trim() || null,
          level: (level === "" ? null : level) as HebrewLevel | null,
          topics,
          tags,
          isPublic,
        })
        toast.success("Сохранено")
      } catch {
        toast.error("Ошибка при сохранении")
      }
    })
  }

  function handleDelete() {
    startTransition(async () => {
      try {
        await deleteMaterial(material.id)
        toast.success("Материал удалён")
        router.push("/teacher/materials")
      } catch {
        toast.error("Ошибка при удалении")
      }
    })
  }

  return (
    <div className="space-y-5">
      {/* File preview */}
      <FilePreview material={material} />

      {/* Edit card */}
      <div className="bg-card border rounded-xl p-5 space-y-4">
        {/* Title */}
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1 block">
            Название
          </label>
          <input aria-label="Название"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>

        {/* Folder */}
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1 block">
            Папка
          </label>
          <div className="relative">
            <Folder className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              list="folders-list"
              value={folder}
              onChange={(e) => setFolder(e.target.value)}
              placeholder="Название папки…"
              className="w-full ps-9 pe-3 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            <datalist id="folders-list">
              {allFolders.map((f) => <option key={f} value={f} />)}
            </datalist>
          </div>
          <p className="text-xs text-muted-foreground mt-1">Введите название или выберите существующую</p>
        </div>

        {/* Level */}
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1 block">
            Уровень
          </label>
          <select aria-label="Уровень"
            value={level}
            onChange={(e) => setLevel(e.target.value as HebrewLevel | "")}
            className="w-full px-3 py-2 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="">— Любой уровень —</option>
            {LEVELS.map((l) => (
              <option key={l} value={l}>{getLevelLabel(l)}</option>
            ))}
          </select>
        </div>

        {/* Topics */}
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1 block">
            Темы
          </label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {topics.map((t) => (
              <span key={t} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium">
                {t}
                <button aria-label="Убрать тему" onClick={() => setTopics((p) => p.filter((x) => x !== t))} className="hover:text-destructive transition-colors">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              onKeyDown={handleTopicKey}
              placeholder="Добавить тему…"
              className="flex-1 px-3 py-1.5 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            <button aria-label="Добавить тему"
              onClick={addTopic}
              className="px-3 py-1.5 rounded-lg border hover:bg-muted transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tags */}
        <div>
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1 block">
            Теги
          </label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {tags.map((t) => (
              <span key={t} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary text-secondary-foreground text-xs font-medium">
                {t}
                <button aria-label="Убрать метку" onClick={() => setTags((p) => p.filter((x) => x !== t))} className="hover:text-destructive transition-colors">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={handleTagKey}
              placeholder="Добавить тег…"
              className="flex-1 px-3 py-1.5 rounded-lg border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            <button aria-label="Добавить метку"
              onClick={addTag}
              className="px-3 py-1.5 rounded-lg border hover:bg-muted transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* isPublic toggle */}
        <button
          onClick={() => setIsPublic((p) => !p)}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border text-sm transition-colors ${
            isPublic
              ? "border-green-300 bg-green-50 dark:bg-green-950/20 dark:border-green-800 text-green-700 dark:text-green-400"
              : "border-border hover:border-primary/40 text-muted-foreground"
          }`}
        >
          {isPublic ? <Globe className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
          <span className="flex-1 text-start font-medium">
            {isPublic ? "Доступен всем ученикам" : "Только назначенным ученикам"}
          </span>
        </button>

        {/* Save button */}
        <button
          onClick={save}
          disabled={isPending}
          className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          <Save className="w-4 h-4" />
          {isPending ? "Сохранение…" : "Сохранить"}
        </button>
      </div>

      {/* Delete zone */}
      <div className="bg-card border border-destructive/20 rounded-xl p-4">
        <h3 className="text-sm font-semibold text-destructive mb-2">Удалить материал</h3>
        {showDeleteConfirm ? (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Материал будет удалён. Действие необратимо.</p>
            <div className="flex gap-2">
              <button
                onClick={handleDelete}
                disabled={isPending}
                className="flex-1 px-3 py-1.5 rounded-lg bg-destructive text-destructive-foreground text-sm font-medium hover:bg-destructive/90 disabled:opacity-50 transition-colors"
              >
                Удалить
              </button>
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 px-3 py-1.5 rounded-lg border text-sm hover:bg-muted transition-colors"
              >
                Отмена
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="flex items-center gap-2 text-sm text-destructive hover:text-destructive/80 transition-colors"
          >
            <Trash2 className="w-4 h-4" /> Удалить материал
          </button>
        )}
      </div>
    </div>
  )
}
