export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { getLevelLabel } from "@/lib/utils"
import { FileText, Music, Video, Image, ExternalLink, Globe, Layers } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { MaterialType } from "@prisma/client"

export const metadata = { title: "Материалы" }

function typeIcon(type: MaterialType) {
  if (type === "IMAGE") return <Image className="w-5 h-5 text-blue-500" />
  if (type === "AUDIO") return <Music className="w-5 h-5 text-purple-500" />
  if (type === "VIDEO") return <Video className="w-5 h-5 text-pink-500" />
  if (type === "PDF") return <FileText className="w-5 h-5 text-red-500" />
  return <FileText className="w-5 h-5 text-muted-foreground" />
}

function typeLabel(type: MaterialType) {
  const map: Record<string, string> = {
    PDF: "PDF", DOCX: "Word", TXT: "Текст", IMAGE: "Изображение",
    AUDIO: "Аудио", VIDEO: "Видео", OTHER: "Файл",
    GOOGLE_DOC: "Google Doc", GOOGLE_SHEET: "Google Sheet", GOOGLE_SLIDES: "Презентация",
  }
  return map[type] ?? type
}

export default async function StudentMaterialsPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
  })

  if (!student) redirect("/login")

  // Public materials visible to all
  const publicMaterials = await db.material.findMany({
    where: { isPublic: true, status: "READY", deletedAt: null },
    orderBy: { createdAt: "desc" },
  })

  // Assigned materials (excluding ones already in public)
  const publicIds = new Set(publicMaterials.map((m) => m.id))
  const assignedRecords = await db.materialAssignment.findMany({
    where: { studentId: student.id },
    include: { material: true },
  })
  const assignedMaterials = assignedRecords
    .filter((a) => a.material.status === "READY" && !a.material.deletedAt && !publicIds.has(a.materialId))
    .map((a) => a.material)

  const all = [...publicMaterials, ...assignedMaterials]

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Материалы</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {all.length > 0 ? `${all.length} материалов доступно` : "Материалов пока нет"}
        </p>
      </div>

      {all.length === 0 ? (
        <div className="text-center py-16">
          <Layers className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-30" />
          <p className="text-muted-foreground">Материалов пока нет</p>
          <p className="text-sm text-muted-foreground mt-1">Преподаватель добавит материалы к занятиям</p>
        </div>
      ) : (
        <>
          {assignedMaterials.length > 0 && (
            <section>
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Назначено вам
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {assignedMaterials.map((m) => (
                  <MaterialCard key={m.id} material={m} isAssigned />
                ))}
              </div>
            </section>
          )}

          {publicMaterials.length > 0 && (
            <section>
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Общие материалы
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {publicMaterials.map((m) => (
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

function MaterialCard({
  material,
  isAssigned = false,
}: {
  material: {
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
  isAssigned?: boolean
}) {
  const href = material.storageUrl ?? "#"

  return (
    <a
      href={href}
      target={material.storageUrl ? "_blank" : undefined}
      rel="noopener noreferrer"
      className="group flex flex-col gap-3 p-4 bg-card border rounded-xl hover:border-primary/40 hover:shadow-sm transition-all"
    >
      {/* Header */}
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
        {material.storageUrl && (
          <ExternalLink className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-0.5 group-hover:text-primary transition-colors" />
        )}
      </div>

      {/* Meta */}
      <div className="flex flex-wrap gap-1.5">
        {isAssigned && (
          <Badge className="text-xs bg-primary/10 text-primary hover:bg-primary/10 border-0">
            Назначено
          </Badge>
        )}
        {!isAssigned && (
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
    </a>
  )
}
