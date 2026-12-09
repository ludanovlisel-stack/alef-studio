export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { MaterialEditForm } from "@/components/materials/MaterialEditForm"
import { AssignMaterialForm } from "@/components/materials/AssignMaterialForm"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"

interface Props { params: Promise<{ id: string }> }

export default async function MaterialDetailPage({ params }: Props) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  if (!teacher) redirect("/login")

  const { id } = await params

  const [material, students, assignments, allFolderRecords] = await Promise.all([
    db.material.findFirst({ where: { id, deletedAt: null } }),
    db.studentProfile.findMany({
      where: { teacherId: teacher.id, archivedAt: null },
      include: { user: { select: { name: true, email: true } } },
      orderBy: { firstName: "asc" },
    }),
    db.materialAssignment.findMany({ where: { materialId: id }, select: { studentId: true } }),
    db.material.findMany({
      where: { deletedAt: null, folder: { not: null } },
      select: { folder: true },
    }),
  ])
  const allFolders = [...new Set(allFolderRecords.map((r) => r.folder!).filter(Boolean))].sort()

  if (!material) redirect("/teacher/materials")

  const assignedIds = new Set(assignments.map((a) => a.studentId))

  const studentsWithAssignment = students.map((s) => ({
    id: s.id,
    name: s.user.name ?? `${s.firstName} ${s.lastName}`,
    assigned: assignedIds.has(s.id),
  }))

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <Link
        href="/teacher/materials"
        className="inline-flex items-center gap-1 text-small text-muted-foreground hover:text-foreground transition-colors"
      >
        <ChevronLeft className="w-4 h-4 rtl:-scale-x-100" /> Все материалы
      </Link>

      {/* Edit form (client component) */}
      <MaterialEditForm material={material} allFolders={allFolders} />

      {/* Assign to students */}
      <div className="bg-card border rounded-card p-5">
        <h2 className="text-small font-semibold text-foreground mb-3">Назначить ученикам</h2>
        <AssignMaterialForm materialId={id} students={studentsWithAssignment} />
      </div>
    </div>
  )
}
