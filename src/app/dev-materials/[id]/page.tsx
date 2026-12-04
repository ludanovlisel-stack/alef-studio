export const dynamic = "force-dynamic"

import { AppShell } from "@/components/layout/AppShell"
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
  const demo = await db.studentProfile.findFirst({ where: { isKid: false, archivedAt: null }, orderBy: [{ teacher: { isDemo: "desc" } }], select: { userId: true } })
  const session = { user: { id: demo!.userId } }

  const { id } = await params

  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
  })
  if (!student) redirect("/login")

  const material = await db.material.findUnique({
    where: { id, deletedAt: null, status: "READY" },
  })
  if (!material) notFound()


  const url = material.storageUrl

  return (<AppShell role="student" displayName="Демо">
    <div className="mx-auto max-w-4xl space-y-5 px-5 py-6 sm:px-8 sm:py-8">
      <Link
        href="/student/materials"
        className="lx-btn-ghost inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium"
      >
        <ChevronLeft className="w-4 h-4 rtl:rotate-180" /> Назад к материалам
      </Link>

      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[32px] leading-tight text-lx-text sm:text-[38px]">{material.title}</h1>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            {material.level && (
              <span className="text-xs font-semibold text-lx-glow border border-[rgba(131,198,190,0.4)] rounded-full px-2 py-0.5">
                {getLevelLabel(material.level)}
              </span>
            )}
            {material.topics.map((t) => (
              <span key={t} className="text-xs text-lx-muted">{t}</span>
            ))}
          </div>
        </div>
        {url && (
          <a
            href={url}
            download
            className="lx-btn-ghost inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-medium shrink-0"
          >
            <Download className="w-4 h-4" /> Скачать
          </a>
        )}
      </div>

      {url ? (
        <FileViewer type={material.type} mimeType={material.mimeType} url={url} title={material.title} />
      ) : (
        <div className="lx-glass lx-rim p-8 text-center text-lx-muted">
          Файл недоступен
        </div>
      )}
    </div></AppShell>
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
      <div className="lx-glass lx-rim overflow-hidden flex items-center justify-center p-4 min-h-48">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={title} className="max-w-full max-h-[70vh] object-contain rounded-lg" />
      </div>
    )
  }

  if (type === "AUDIO" || mimeType?.startsWith("audio/")) {
    return (
      <div className="lx-glass lx-rim p-8 flex flex-col items-center gap-4">
        <div className="w-16 h-16 rounded-full border border-[rgba(246,230,204,0.4)] bg-[radial-gradient(circle_at_35%_30%,rgba(249,220,174,0.3),rgba(16,73,75,0.6))] flex items-center justify-center">
          <Music className="w-8 h-8 text-lx-sand" strokeWidth={1.4} />
        </div>
        <p className="text-sm font-medium text-lx-text">{title}</p>
        <audio controls src={url} className="w-full max-w-md" />
      </div>
    )
  }

  if (type === "VIDEO" || mimeType?.startsWith("video/")) {
    return (
      <div className="overflow-hidden rounded-[22px] border border-[rgba(246,230,204,0.2)] bg-black">
        <video controls src={url} className="w-full max-h-[70vh]" />
      </div>
    )
  }

  if (type === "PDF") {
    return (
      <div className="overflow-hidden rounded-[22px] border border-[rgba(246,230,204,0.2)]" style={{ height: "75vh" }}>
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
      <div className="overflow-hidden rounded-[22px] border border-[rgba(246,230,204,0.2)]" style={{ height: "75vh" }}>
        <iframe src={viewerUrl} className="w-full h-full" title={title} />
      </div>
    )
  }

  if (type === "TXT" || mimeType === "text/plain") {
    return (
      <div className="overflow-hidden rounded-[22px] border border-[rgba(246,230,204,0.2)]" style={{ height: "60vh" }}>
        <iframe src={url} className="w-full h-full bg-white dark:bg-neutral-900" title={title} />
      </div>
    )
  }

  return (
    <div className="lx-glass lx-rim p-8 text-center space-y-4">
      <div className="w-16 h-16 rounded-2xl border border-[rgba(246,230,204,0.22)] bg-[rgba(4,31,36,0.5)] flex items-center justify-center mx-auto">
        {type === "PDF" ? (
          <FileText className="w-8 h-8 text-lx-sand" />
        ) : (
          <File className="w-8 h-8 text-lx-cream/70" />
        )}
      </div>
      <p className="text-lx-muted text-sm">Предварительный просмотр недоступен</p>
      <a
        href={url}
        download
        className="lx-btn-sand inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-semibold"
      >
        <Download className="w-4 h-4" /> Скачать файл
      </a>
    </div>
  )
}
