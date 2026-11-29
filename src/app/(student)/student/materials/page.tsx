export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { MaterialsClientView } from "@/components/student/MaterialsClientView"

export const metadata = { title: "Материалы" }

export default async function StudentMaterialsPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
  })

  if (!student) redirect("/login")

  const publicMaterials = await db.material.findMany({
    where: { isPublic: true, status: "READY", deletedAt: null },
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

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Материалы</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {total > 0 ? `${total} материалов доступно` : "Материалов пока нет"}
        </p>
      </div>
      <MaterialsClientView
        publicMaterials={publicMaterials}
        assignedMaterials={assignedMaterials}
      />
    </div>
  )
}
