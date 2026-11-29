"use client"

import { useState } from "react"
import Link from "next/link"
import { getLevelLabel } from "@/lib/utils"
import { FileText, Music, Video, Image, Eye, Globe, Layers } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { MaterialType } from "@prisma/client"

interface Material {
  id: string
  title: string
  type: MaterialType
  storageUrl: string | null
  level: string | null
  topics: string[]
  tags: string[]
  isPublic: boolean
  originalName: string | null
  fileSize: number | null
}

function typeIcon(type: MaterialType) {
  if (type === "IMAGE") return <Image className="w-5 h-5 text-emerald-500" />
  if (type === "AUDIO") return <Music className="w-5 h-5 text-purple-500" />
  if (type === "VIDEO") return <Video className="w-5 h-5 text-pink-500" />
  if (type === "PDF") return <FileText className="w-5 h-5 text-orange-500" />
  return <FileText className="w-5 h-5 text-blue-500" />
}

function typeLabel(type: MaterialType) {
  const map: Record<string, string> = {
    PDF: "PDF", DOCX: "Word", TXT: "Текст", IMAGE: "Изображение",
    AUDIO: "Аудио", VIDEO: "Видео", OTHER: "Файл",
    GOOGLE_DOC: "Google Doc", GOOGLE_SHEET: "Google Sheet", GOOGLE_SLIDES: "Презентация",
  }
  return map[type] ?? type
}

type FilterType = "ALL" | "AUDIO" | "VIDEO" | "PDF" | "IMAGE" | "DOC"

const CATEGORIES: { key: FilterType; label: string; emoji: string; color: string; active: string; types: MaterialType[] }[] = [
  { key: "ALL",   label: "Все",         emoji: "📚", color: "bg-purple-50 text-purple-700 border-purple-200",  active: "bg-purple-200 text-purple-800 border-purple-300",  types: [] },
  { key: "AUDIO", label: "Аудио",       emoji: "🎵", color: "bg-teal-50 text-teal-700 border-teal-200",        active: "bg-teal-200 text-teal-800 border-teal-300",        types: ["AUDIO"] },
  { key: "VIDEO", label: "Видео",       emoji: "🎬", color: "bg-pink-50 text-pink-700 border-pink-200",        active: "bg-pink-200 text-pink-800 border-pink-300",        types: ["VIDEO"] },
  { key: "PDF",   label: "PDF",         emoji: "📄", color: "bg-orange-50 text-orange-700 border-orange-200",  active: "bg-orange-200 text-orange-800 border-orange-300",  types: ["PDF"] },
  { key: "IMAGE", label: "Изображения", emoji: "🖼️", color: "bg-emerald-50 text-emerald-700 border-emerald-200", active: "bg-emerald-200 text-emerald-800 border-emerald-300", types: ["IMAGE"] },
  { key: "DOC",   label: "Документы",   emoji: "📝", color: "bg-blue-50 text-blue-700 border-blue-200",        active: "bg-blue-200 text-blue-800 border-blue-300",        types: ["DOCX", "TXT", "GOOGLE_DOC", "GOOGLE_SHEET", "GOOGLE_SLIDES", "OTHER"] },
]

function MaterialCard({ material, isAssigned }: { material: Material; isAssigned?: boolean }) {
  return (
    <Link
      href={`/student/materials/${material.id}`}
      className="group flex flex-col gap-3 p-4 bg-card border rounded-xl hover:border-primary/40 hover:shadow-sm transition-all"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
          {typeIcon(material.type)}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-foreground leading-tight line-clamp-2 group-hover:text-primary transition-colors">
            {material.title}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">{typeLabel(material.type)}</p>
        </div>
        <Eye className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-0.5 group-hover:text-primary transition-colors" />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {isAssigned ? (
          <Badge className="text-xs bg-primary/10 text-primary hover:bg-primary/10 border-0">Назначено</Badge>
        ) : (
          <Badge variant="outline" className="text-xs gap-1">
            <Globe className="w-2.5 h-2.5" /> Общий
          </Badge>
        )}
        {material.level && (
          <Badge variant="secondary" className="text-xs">{getLevelLabel(material.level)}</Badge>
        )}
        {material.topics.slice(0, 2).map((t) => (
          <Badge key={t} variant="outline" className="text-xs">{t}</Badge>
        ))}
        {material.topics.length > 2 && (
          <span className="text-xs text-muted-foreground">+{material.topics.length - 2}</span>
        )}
      </div>
    </Link>
  )
}

export function MaterialsClientView({
  publicMaterials,
  assignedMaterials,
}: {
  publicMaterials: Material[]
  assignedMaterials: Material[]
}) {
  const [filter, setFilter] = useState<FilterType>("ALL")

  const all = [...assignedMaterials, ...publicMaterials]
  const assignedIds = new Set(assignedMaterials.map((m) => m.id))

  function matchesFilter(m: Material): boolean {
    if (filter === "ALL") return true
    const cat = CATEGORIES.find((c) => c.key === filter)
    if (!cat || cat.types.length === 0) return true
    return cat.types.includes(m.type)
  }

  const filtered = all.filter(matchesFilter)
  const filteredAssigned = filtered.filter((m) => assignedIds.has(m.id))
  const filteredPublic = filtered.filter((m) => !assignedIds.has(m.id))

  if (all.length === 0) {
    return (
      <div className="text-center py-16">
        <Layers className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-30" />
        <p className="text-muted-foreground">Материалов пока нет</p>
        <p className="text-sm text-muted-foreground mt-1">Преподаватель добавит материалы к занятиям</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Category filter chips */}
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => {
          const count = cat.key === "ALL" ? all.length : all.filter((m) => cat.types.includes(m.type)).length
          if (count === 0 && cat.key !== "ALL") return null
          const isActive = filter === cat.key
          return (
            <button
              key={cat.key}
              onClick={() => setFilter(cat.key)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-sm font-medium transition-all ${
                isActive ? cat.active : cat.color + " hover:opacity-80"
              }`}
            >
              <span>{cat.emoji}</span>
              <span>{cat.label}</span>
              <span className={`ml-0.5 text-xs font-bold ${isActive ? "opacity-80" : "opacity-60"}`}>
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {filtered.length === 0 ? (
        <p className="text-center py-8 text-muted-foreground text-sm">Нет материалов в этой категории</p>
      ) : (
        <>
          {filteredAssigned.length > 0 && (
            <section>
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Назначено вам
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredAssigned.map((m) => (
                  <MaterialCard key={m.id} material={m} isAssigned />
                ))}
              </div>
            </section>
          )}

          {filteredPublic.length > 0 && (
            <section>
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Общие материалы
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredPublic.map((m) => (
                  <MaterialCard key={m.id} material={m} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
