export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { redirect } from "next/navigation"
import Link from "next/link"
import { MaterialType, HebrewLevel } from "@prisma/client"
import { getLevelLabel } from "@/lib/utils"
import { MaterialUpload } from "@/components/materials/MaterialUpload"
import { FileText, Image as ImageIcon, Music, Video, File, Search } from "lucide-react"

const TYPE_ICONS: Record<string, React.ReactNode> = {
  PDF: <FileText className="h-4 w-4 text-red-500" />,
  DOCX: <FileText className="h-4 w-4 text-blue-500" />,
  TXT: <FileText className="h-4 w-4" />,
  IMAGE: <ImageIcon className="h-4 w-4 text-green-500" />,
  AUDIO: <Music className="h-4 w-4 text-purple-500" />,
  VIDEO: <Video className="h-4 w-4 text-orange-500" />,
}

const TYPE_LABELS: Record<string, string> = {
  PDF: "PDF",
  DOCX: "Word",
  TXT: "Текст",
  IMAGE: "Изображение",
  AUDIO: "Аудио",
  VIDEO: "Видео",
  GOOGLE_DOC: "Google Doc",
  GOOGLE_SHEET: "Google Таблица",
  GOOGLE_SLIDES: "Google Слайды",
  OTHER: "Другое",
}

function formatSize(bytes: number | null) {
  if (!bytes) return ""
  if (bytes < 1024) return `${bytes} Б`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} КБ`
  return `${(bytes / 1024 / 1024).toFixed(1)} МБ`
}

export default async function MaterialsPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; level?: string; type?: string }>
}) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const sp = await searchParams
  const search = sp.search ?? ""
  const level = sp.level as HebrewLevel | undefined
  const type = sp.type as MaterialType | undefined

  const where = {
    deletedAt: null,
    ...(level ? { level } : {}),
    ...(type ? { type } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: "insensitive" as const } },
            { tags: { has: search } },
          ],
        }
      : {}),
  }

  const materials = await db.material.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 50,
  })

  const levels = Object.values(HebrewLevel)
  const types = Object.values(MaterialType)

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Материалы</h1>
          <p className="text-muted-foreground">Библиотека учебных материалов</p>
        </div>
      </div>

      {/* Upload zone */}
      <div className="rounded-xl border bg-card p-4">
        <h2 className="text-sm font-semibold mb-3">Загрузить файлы</h2>
        <MaterialUpload />
      </div>

      {/* Filters */}
      <form className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            name="search"
            defaultValue={search}
            placeholder="Поиск по названию, тегам..."
            className="w-full pl-9 pr-4 py-2 rounded-lg border bg-background text-sm"
          />
        </div>
        <select
          name="level"
          defaultValue={level ?? ""}
          className="rounded-lg border bg-background px-3 py-2 text-sm"
        >
          <option value="">Все уровни</option>
          {levels.map((l) => (
            <option key={l} value={l}>{getLevelLabel(l)}</option>
          ))}
        </select>
        <select
          name="type"
          defaultValue={type ?? ""}
          className="rounded-lg border bg-background px-3 py-2 text-sm"
        >
          <option value="">Все типы</option>
          {types.map((t) => (
            <option key={t} value={t}>{TYPE_LABELS[t] ?? t}</option>
          ))}
        </select>
        <button
          type="submit"
          className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium"
        >
          Найти
        </button>
      </form>

      {/* Grid */}
      {materials.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <File className="mx-auto h-12 w-12 mb-3 opacity-30" />
          <p>Материалы не найдены</p>
          <p className="text-sm">Загрузите первый файл выше</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {materials.map((m) => (
            <Link
              key={m.id}
              href={`/teacher/materials/${m.id}`}
              className="rounded-xl border bg-card p-4 hover:bg-muted/30 transition-colors group"
            >
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  {TYPE_ICONS[m.type] ?? <File className="h-4 w-4" />}
                  <span className="text-xs text-muted-foreground">{TYPE_LABELS[m.type] ?? m.type}</span>
                </div>
                {m.level && (
                  <span className="text-xs bg-primary/10 text-primary rounded-full px-2 py-0.5">
                    {getLevelLabel(m.level)}
                  </span>
                )}
              </div>
              <h3 className="font-medium leading-tight line-clamp-2 group-hover:text-primary transition-colors">
                {m.title}
              </h3>
              <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                <span>{formatSize(m.fileSize)}</span>
                <span>
                  {m.status === "READY" ? "✓ Готов" : m.status === "ERROR" ? "⚠ Ошибка" : "⏳"}
                </span>
              </div>
              {m.tags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {m.tags.slice(0, 3).map((tag) => (
                    <span key={tag} className="text-xs bg-muted rounded px-1.5 py-0.5">{tag}</span>
                  ))}
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
