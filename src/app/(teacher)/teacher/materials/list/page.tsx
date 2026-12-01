export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { redirect } from "next/navigation"
import Link from "next/link"
import { MaterialType, HebrewLevel } from "@prisma/client"
import { getLevelLabel } from "@/lib/utils"
import { MaterialUpload } from "@/components/materials/MaterialUpload"
import { MaterialDeleteButton } from "@/components/materials/MaterialDeleteButton"
import { MaterialFolderButton } from "@/components/materials/MaterialFolderButton"
import { FileText, Image as ImageIcon, Music, Video, File, ArrowLeft, Folder, FolderOpen } from "lucide-react"

export const metadata = { title: "Мои материалы" }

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

export default async function MaterialsListPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; level?: string; type?: string; folder?: string }>
}) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const sp = await searchParams
  const search = sp.search ?? ""
  const level = sp.level as HebrewLevel | undefined
  const validTypes = Object.values(MaterialType)
  const type = sp.type && validTypes.includes(sp.type as MaterialType)
    ? (sp.type as MaterialType)
    : undefined
  const folderFilter = sp.folder ?? null

  const where = {
    deletedAt: null,
    ...(level ? { level } : {}),
    ...(type ? { type } : {}),
    ...(folderFilter !== null ? { folder: folderFilter === "__none__" ? null : folderFilter } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: "insensitive" as const } },
            { tags: { has: search } },
          ],
        }
      : {}),
  }

  const [materials, folderRecords] = await Promise.all([
    db.material.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    db.material.findMany({
      where: { deletedAt: null, folder: { not: null } },
      select: { folder: true },
    }),
  ])

  const allFolders = [...new Set(folderRecords.map((r) => r.folder!).filter(Boolean))].sort()

  // Group materials by folder when no folder filter active
  const grouped: { folder: string | null; items: typeof materials }[] = []
  if (!folderFilter && !search) {
    const byFolder = new Map<string, typeof materials>()
    const noFolder: typeof materials = []
    for (const m of materials) {
      if (m.folder) {
        if (!byFolder.has(m.folder)) byFolder.set(m.folder, [])
        byFolder.get(m.folder)!.push(m)
      } else {
        noFolder.push(m)
      }
    }
    for (const [f, items] of byFolder) grouped.push({ folder: f, items })
    if (noFolder.length > 0) grouped.push({ folder: null, items: noFolder })
  }

  const levels = Object.values(HebrewLevel)
  const showGrouped = !folderFilter && !search && grouped.length > 0

  return (
    <div className="p-5 max-w-2xl mx-auto space-y-5 pb-10">
      <div className="pt-1 flex items-center gap-3">
        <Link href="/teacher/materials" className="text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Мои материалы</h1>
          <p className="text-sm text-muted-foreground">Файлы, ссылки и тексты для занятий</p>
        </div>
      </div>

      {/* Upload zone */}
      <div className="rounded-2xl border bg-white p-4 shadow-sm">
        <h2 className="text-sm font-semibold mb-3">Загрузить файлы</h2>
        <MaterialUpload />
      </div>

      {/* Folder chips / hint */}
      {allFolders.length === 0 && materials.length > 0 && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/40 rounded-xl px-4 py-2.5">
          <Folder className="w-3.5 h-3.5 shrink-0" />
          <span>Нажмите <strong>«В папку»</strong> рядом с любым материалом, чтобы создать первую папку</span>
        </div>
      )}
      {allFolders.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Папки</p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/teacher/materials/list"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                !folderFilter
                  ? "bg-violet-100 border-violet-300 text-violet-800"
                  : "bg-white border-border text-muted-foreground hover:text-foreground hover:border-primary/40"
              }`}
            >
              Все материалы
            </Link>
            {allFolders.map((f) => (
              <Link
                key={f}
                href={`/teacher/materials/list?folder=${encodeURIComponent(f)}`}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                  folderFilter === f
                    ? "bg-violet-100 border-violet-300 text-violet-800"
                    : "bg-white border-border text-muted-foreground hover:text-foreground hover:border-primary/40"
                }`}
              >
                {folderFilter === f ? (
                  <FolderOpen className="h-3.5 w-3.5" />
                ) : (
                  <Folder className="h-3.5 w-3.5" />
                )}
                {f}
              </Link>
            ))}
            <Link
              href="/teacher/materials/list?folder=__none__"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                folderFilter === "__none__"
                  ? "bg-violet-100 border-violet-300 text-violet-800"
                  : "bg-white border-border text-muted-foreground hover:text-foreground hover:border-primary/40"
              }`}
            >
              Без папки
            </Link>
          </div>
        </div>
      )}

      {/* Search + level filter */}
      <form className="flex flex-wrap gap-3">
        {folderFilter && (
          <input type="hidden" name="folder" value={folderFilter} />
        )}
        <div className="relative flex-1 min-w-48">
          <input
            name="search"
            defaultValue={search}
            placeholder="Название, имя файла или папка"
            className="w-full pl-9 pr-4 py-2 rounded-xl border bg-white text-sm"
          />
        </div>
        <select
          name="level"
          defaultValue={level ?? ""}
          className="rounded-xl border bg-white px-3 py-2 text-sm"
        >
          <option value="">Все уровни</option>
          {levels.map((l) => (
            <option key={l} value={l}>{getLevelLabel(l)}</option>
          ))}
        </select>
        <button type="submit" className="bg-foreground text-background px-4 py-2 rounded-xl text-sm font-medium">
          Найти
        </button>
      </form>

      {/* Materials list */}
      {materials.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <File className="mx-auto h-12 w-12 mb-3 opacity-30" />
          <p>Материалы не найдены</p>
          <p className="text-sm">Загрузите первый файл выше</p>
        </div>
      ) : showGrouped ? (
        /* Grouped by folder */
        <div className="space-y-5">
          {grouped.map(({ folder, items }) => (
            <section key={folder ?? "__none__"}>
              <div className="flex items-center gap-2 mb-2">
                {folder ? (
                  <>
                    <Folder className="h-4 w-4 text-violet-500 shrink-0" />
                    <Link
                      href={`/teacher/materials/list?folder=${encodeURIComponent(folder)}`}
                      className="text-sm font-semibold text-foreground hover:text-violet-600 transition-colors"
                    >
                      {folder}
                    </Link>
                  </>
                ) : (
                  <>
                    <File className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span className="text-sm font-semibold text-muted-foreground">Без папки</span>
                  </>
                )}
                <span className="text-xs text-muted-foreground">({items.length})</span>
              </div>
              <div className="space-y-2">
                {items.map((m) => <MaterialRow key={m.id} m={m} allFolders={allFolders} />)}
              </div>
            </section>
          ))}
        </div>
      ) : (
        /* Flat list (filtered) */
        <div className="space-y-2">
          {materials.map((m) => <MaterialRow key={m.id} m={m} allFolders={allFolders} />)}
        </div>
      )}
    </div>
  )
}

function MaterialRow({ m, allFolders }: {
  m: { id: string; title: string; type: string; level: string | null; fileSize: number | null; tags: string[]; folder: string | null }
  allFolders: string[]
}) {
  return (
    <div className="flex items-center gap-2 p-4 bg-white border rounded-2xl hover:shadow-sm transition-all group">
      <Link
        href={`/teacher/materials/${m.id}`}
        className="flex items-center gap-3 flex-1 min-w-0"
      >
        <div className="w-9 h-9 rounded-xl bg-muted flex items-center justify-center shrink-0">
          {TYPE_ICONS[m.type] ?? <File className="h-4 w-4" />}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-medium text-sm truncate group-hover:text-violet-600 transition-colors">
            {m.title}
          </p>
          <p className="text-xs text-muted-foreground">
            {TYPE_LABELS[m.type] ?? m.type}
            {m.level ? ` · ${getLevelLabel(m.level)}` : ""}
            {formatSize(m.fileSize) ? ` · ${formatSize(m.fileSize)}` : ""}
          </p>
        </div>
      </Link>
      <MaterialFolderButton
        materialId={m.id}
        currentFolder={m.folder}
        allFolders={allFolders}
      />
      <MaterialDeleteButton materialId={m.id} materialTitle={m.title} />
    </div>
  )
}
