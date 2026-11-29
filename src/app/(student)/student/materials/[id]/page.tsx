export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { db } from "@/server/db"
import { redirect, notFound } from "next/navigation"
import Link from "next/link"
import { ChevronLeft, Download, Music, FileText, File } from "lucide-react"
import { getLevelLabel } from "@/lib/utils"

export default async function StudentMaterialPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const { id } = await params

  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
  })
  if (!student) redirect("/login")

  const material = await db.material.findUnique({
    where: { id, deletedAt: null, status: "READY" },
  })
  if (!material) notFound()

  if (!material.isPublic) {
    const assignment = await db.materialAssignment.findFirst({
      where: { materialId: id, studentId: student.id },
    })
    if (!assignment) notFound()
  }

  const url = material.storageUrl

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-4">
      <Link
        href="/student/materials"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ChevronLeft className="w-4 h-4" /> Назад к материалам
      </Link>

      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold">{material.title}</h1>
          <div className="flex flex-wrap gap-2 mt-1">
            {material.level && (
              <span className="text-xs bg-primary/10 text-primary rounded-full px-2 py-0.5">
                {getLevelLabel(material.level)}
              </span>
            )}
            {material.topics.map((t) => (
              <span key={t} className="text-xs text-muted-foreground">{t}</span>
            ))}
          </div>
        </div>
        {url && (
          <a
            href={url}
            download
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm hover:bg-muted transition-colors shrink-0"
          >
            <Download className="w-4 h-4" /> Скачать
          </a>
        )}
      </div>

      {url ? (
        <FileViewer type={material.type} mimeType={material.mimeType} url={url} title={material.title} />
      ) : (
        <div className="bg-card border rounded-xl p-8 text-center text-muted-foreground">
          Файл недоступен
        </div>
      )}
    </div>
  )
}

function FileViewer({
  type,
  mimeType,
  url,
  title,
}: {
  type: string
  mimeType: string | null
  url: string
  title: string
}) {
  if (type === "IMAGE" || mimeType?.startsWith("image/")) {
    return (
      <div className="rounded-xl overflow-hidden border bg-muted/30 flex items-center justify-center p-4 min-h-48">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={title} className="max-w-full max-h-[70vh] object-contain rounded-lg" />
      </div>
    )
  }

  if (type === "AUDIO" || mimeType?.startsWith("audio/")) {
    return (
      <div className="bg-card border rounded-xl p-8 flex flex-col items-center gap-4">
        <div className="w-16 h-16 rounded-full bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
          <Music className="w-8 h-8 text-purple-500" />
        </div>
        <p className="text-sm font-medium">{title}</p>
        <audio controls src={url} className="w-full max-w-md" />
      </div>
    )
  }

  if (type === "VIDEO" || mimeType?.startsWith("video/")) {
    return (
      <div className="rounded-xl overflow-hidden border bg-black">
        <video controls src={url} className="w-full max-h-[70vh]" />
      </div>
    )
  }

  if (type === "PDF") {
    return (
      <div className="rounded-xl overflow-hidden border" style={{ height: "75vh" }}>
        <iframe src={url} className="w-full h-full" title={title} />
      </div>
    )
  }

  if (
    type === "DOCX" ||
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const viewerUrl = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`
    return (
      <div className="rounded-xl overflow-hidden border" style={{ height: "75vh" }}>
        <iframe src={viewerUrl} className="w-full h-full" title={title} />
      </div>
    )
  }

  if (type === "TXT" || mimeType === "text/plain") {
    return (
      <div className="rounded-xl overflow-hidden border" style={{ height: "60vh" }}>
        <iframe src={url} className="w-full h-full bg-white dark:bg-neutral-900" title={title} />
      </div>
    )
  }

  return (
    <div className="bg-card border rounded-xl p-8 text-center space-y-4">
      <div className="w-16 h-16 rounded-xl bg-muted flex items-center justify-center mx-auto">
        {type === "PDF" ? (
          <FileText className="w-8 h-8 text-red-500" />
        ) : (
          <File className="w-8 h-8 text-muted-foreground" />
        )}
      </div>
      <p className="text-muted-foreground text-sm">Предварительный просмотр недоступен</p>
      <a
        href={url}
        download
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
      >
        <Download className="w-4 h-4" /> Скачать файл
      </a>
    </div>
  )
}
