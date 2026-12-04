export const dynamic = "force-dynamic"

import { AppShell } from "@/components/layout/AppShell"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { MaterialsClientView } from "@/components/student/MaterialsClientView"
import { Library } from "lucide-react"


export default async function StudentMaterialsPage() {
  const ma = await db.materialAssignment.findFirst({ where: { material: { status: "READY", deletedAt: null } }, select: { studentId: true } })
  const demo = await db.studentProfile.findFirst({ where: { id: ma?.studentId }, orderBy: [{ teacher: { isDemo: "desc" } }], select: { userId: true } })
  const session = { user: { id: demo!.userId } }

  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
  })

  if (!student) redirect("/login")

  const publicMaterials = await db.material.findMany({
    where: { status: "READY", deletedAt: null }, take: 7,
    orderBy: { createdAt: "desc" },
  })

  const publicIds = new Set(publicMaterials.map((m) => m.id))
  const assignedRecords = await db.materialAssignment.findMany({
    where: { studentId: student.id },
    include: { material: true },
  })
  const assignedMaterials = assignedRecords
    .filter((a) => a.material.status === "READY" && !a.material.deletedAt && !publicIds.has(a.materialId))
    .map((a) => a.material)

  const total = publicMaterials.length + assignedMaterials.length

  return (<AppShell role="student" displayName="Демо">
    <div className="mx-auto max-w-5xl space-y-6 px-5 py-6 sm:px-8 sm:py-8">
      <header className="flex items-center gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[rgba(246,230,204,0.25)] bg-[rgba(4,31,36,0.45)]">
          <Library className="h-7 w-7 text-lx-sand drop-shadow-[0_0_8px_rgba(223,189,145,0.4)]" strokeWidth={1.4} />
        </span>
        <div className="min-w-0">
          <h1 className="text-[36px] leading-tight text-lx-text sm:text-[42px]">Материалы</h1>
          <p className="mt-1.5 text-sm text-lx-muted">
            {total > 0 ? `${total} материалов доступно` : "Материалов пока нет"}
          </p>
        </div>
      </header>
      <MaterialsClientView
        publicMaterials={publicMaterials}
        assignedMaterials={assignedMaterials}
      />
    </div></AppShell>
  )
}
