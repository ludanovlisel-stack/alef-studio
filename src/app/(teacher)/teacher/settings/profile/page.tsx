export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ArrowLeft } from "lucide-react"
import TeacherProfileForm from "@/components/teacher/TeacherProfileForm"

export default async function TeacherProfilePage() {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")

  const teacher = await db.teacherProfile.findUnique({
    where: { userId: session.user.id },
    include: { user: { select: { email: true, name: true } } },
  })
  if (!teacher) redirect("/teacher")

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <Link href="/teacher/settings">
          <Button variant="ghost" size="sm" className="-ms-2 mb-3">
            <ArrowLeft className="w-4 h-4 me-2 rtl:-scale-x-100" />
            Назад
          </Button>
        </Link>
        <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Профиль</h1>
        <p className="text-small text-muted-foreground mt-1">{teacher.user.email}</p>
      </div>

      <TeacherProfileForm
        teacherId={teacher.id}
        initialData={{
          phone: teacher.phone ?? "",
          telegram: teacher.telegram ?? "",
          whatsapp: teacher.whatsapp ?? "",
          website: teacher.website ?? "",
          meetLink: teacher.meetLink ?? "",
          bio: teacher.bio ?? "",
          timezone: teacher.timezone,
          currency: teacher.currency,
        }}
      />
    </div>
  )
}
