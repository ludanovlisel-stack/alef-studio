import Link from "next/link"
import { schoolLessonsForStudent } from "@/server/services/school-lessons"
import { gradeLetter } from "@/lib/school-curriculum"

/** On the children's pages: a way to the lessons of the school curriculum, when the teacher chose a grade */
export async function SchoolLessonsBanner({ student, className }: { student: { schoolGrade: number | null; bagrutTrack: string | null }; className?: string }) {
  if (!student.schoolGrade && !student.bagrutTrack) return null
  const lessons = await schoolLessonsForStudent(student)
  if (!lessons.length) return null
  return (
    <Link href="/student/school" className={`ds-press flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm hover:shadow-md ${className ?? ""}`}>
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-[30px]">📘</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[18px] font-semibold text-slate-900">
          Уроки моего класса{student.schoolGrade ? <> <span className="font-hebrew" dir="rtl">{gradeLetter(student.schoolGrade)}</span></> : null}
        </span>
        <span className="block text-sm text-slate-600">{lessons.length} уроков по школьной программе ▶</span>
      </span>
    </Link>
  )
}
