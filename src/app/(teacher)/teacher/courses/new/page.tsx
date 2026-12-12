export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ArrowLeft } from "lucide-react"
import CourseForm from "@/components/course/CourseForm"

export default async function NewCoursePage() {
  const session = await auth()
  // The page checks the role itself: a student's request must not reach its data even past the layout (audit 12.12.2026)
  if (session?.user?.role !== "TEACHER") redirect("/login")

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <Link href="/teacher/courses">
          <Button variant="ghost" size="sm" className="-ms-2 mb-3">
            <ArrowLeft className="w-4 h-4 me-2 rtl:-scale-x-100" />
            К курсам
          </Button>
        </Link>
        <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Новый курс</h1>
        <p className="text-muted-foreground text-small mt-1">Создайте учебный курс и добавьте в него уроки</p>
      </div>

      <CourseForm />
    </div>
  )
}
