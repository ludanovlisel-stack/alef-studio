export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ArrowLeft } from "lucide-react"
import CourseForm from "@/components/course/CourseForm"

export default async function NewCoursePage() {
  const session = await auth()
  if (!session?.user) redirect("/login")

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <Link href="/teacher/courses">
          <Button variant="ghost" size="sm" className="-ms-2 mb-3">
            <ArrowLeft className="w-4 h-4 me-2 rtl:-scale-x-100" />
            К курсам
          </Button>
        </Link>
        <h1 className="text-2xl font-bold text-foreground">Новый курс</h1>
        <p className="text-muted-foreground text-sm mt-1">Создайте учебный курс и добавьте в него уроки</p>
      </div>

      <CourseForm />
    </div>
  )
}
