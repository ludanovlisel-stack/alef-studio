"use client"

import { useState } from "react"
import Link from "next/link"
import { getLevelLabel } from "@/lib/utils"
import { FileText, Music, Video, Image, Eye, Globe, Layers, Library, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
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
  if (type === "IMAGE") return <Image className="w-5 h-5 text-lx-glow" strokeWidth={1.6} />
  if (type === "AUDIO") return <Music className="w-5 h-5 text-lx-sand" strokeWidth={1.6} />
  if (type === "VIDEO") return <Video className="w-5 h-5 text-lx-coral" strokeWidth={1.6} />
  if (type === "PDF") return <FileText className="w-5 h-5 text-lx-sand" strokeWidth={1.6} />
  return <FileText className="w-5 h-5 text-lx-cream" strokeWidth={1.6} />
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

const CATEGORIES: { key: FilterType; label: string; icon: LucideIcon; types: MaterialType[] }[] = [
  { key: "ALL",   label: "Все",         icon: Library,  types: [] },
  { key: "AUDIO", label: "Аудио",       icon: Music,    types: ["AUDIO"] },
  { key: "VIDEO", label: "Видео",       icon: Video,    types: ["VIDEO"] },
  { key: "PDF",   label: "PDF",         icon: FileText, types: ["PDF"] },
  { key: "IMAGE", label: "Изображения", icon: Image,    types: ["IMAGE"] },
  { key: "DOC",   label: "Документы",   icon: FileText, types: ["DOCX", "TXT", "GOOGLE_DOC", "GOOGLE_SHEET", "GOOGLE_SLIDES", "OTHER"] },
]

const TAG = "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs"

function MaterialCard({ material, isAssigned }: { material: Material; isAssigned?: boolean }) {
  return (
    <Link
      href={`/student/materials/${material.id}`}
      className="lx-glass lx-rim group flex flex-col gap-3 p-4 transition-transform duration-200 hover:-translate-y-0.5"
    >
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-2xl border border-[rgba(246,230,204,0.22)] bg-[rgba(4,31,36,0.5)] flex items-center justify-center shrink-0">
          {typeIcon(material.type)}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[15px] font-medium text-lx-text leading-tight line-clamp-2">
            {material.title}
          </p>
          <p className="text-xs text-lx-muted mt-1">{typeLabel(material.type)}</p>
        </div>
        <Eye className="w-4 h-4 text-lx-cream/60 shrink-0 mt-0.5 group-hover:text-lx-sand transition-colors" />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {isAssigned ? (
          <span className={cn(TAG, "border-[rgba(223,189,145,0.5)] bg-[rgba(223,189,145,0.12)] font-semibold text-lx-sand")}>Назначено</span>
        ) : (
          <span className={cn(TAG, "border-[rgba(246,230,204,0.2)] text-lx-cream")}>
            <Globe className="w-2.5 h-2.5" /> Общий
          </span>
        )}
        {material.level && (
          <span className={cn(TAG, "border-[rgba(131,198,190,0.4)] font-semibold text-lx-glow")}>{getLevelLabel(material.level)}</span>
        )}
        {material.topics.slice(0, 2).map((t) => (
          <span key={t} className={cn(TAG, "border-[rgba(246,230,204,0.16)] text-lx-muted")}>{t}</span>
        ))}
        {material.topics.length > 2 && (
          <span className="text-xs text-lx-muted">+{material.topics.length - 2}</span>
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
      <div className="lx-glass lx-rim text-center px-6 py-14">
        <Layers className="w-12 h-12 mx-auto mb-4 text-lx-sand/50" strokeWidth={1.2} />
        <p className="font-display text-[24px] text-lx-text">Материалов пока нет</p>
        <p className="text-sm text-lx-muted mt-1">Преподаватель добавит материалы к занятиям</p>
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
          const Icon = cat.icon
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => setFilter(cat.key)}
              aria-pressed={isActive}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors",
                isActive ? "lx-btn-sand font-semibold" : "lx-btn-ghost",
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{cat.label}</span>
              <span className={`ml-0.5 text-xs font-bold ${isActive ? "opacity-80" : "opacity-60"}`}>
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {filtered.length === 0 ? (
        <p className="text-center py-8 text-lx-muted text-sm">Нет материалов в этой категории</p>
      ) : (
        <>
          {filteredAssigned.length > 0 && (
            <section>
              <p role="heading" aria-level={2} className="text-[12px] font-semibold text-lx-sand/85 uppercase tracking-[0.16em] mb-3">
                Назначено вам
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredAssigned.map((m) => (
                  <MaterialCard key={m.id} material={m} isAssigned />
                ))}
              </div>
            </section>
          )}

          {filteredPublic.length > 0 && (
            <section>
              <p role="heading" aria-level={2} className="text-[12px] font-semibold text-lx-sand/85 uppercase tracking-[0.16em] mb-3">
                Общие материалы
              </p>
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
