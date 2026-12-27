export const dynamic = "force-dynamic"

import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { db } from "@/server/db"
import { asKidsGroup, presetFor } from "@/lib/kids-test"
import { byPart, toKidsTask } from "@/server/services/kids-test"
import { KidsTestShow, type KidsShowStep } from "@/components/diagnostic/KidsTestShow"

export const metadata = { title: "Детский тест" }

// The children's test on the shared screen. Only the teacher opens it; only approved tasks are in it.
export default async function ShowKidsTestPage({ searchParams }: { searchParams: Promise<{ student?: string }> }) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")
  const { student } = await searchParams

  const [rows, students] = await Promise.all([
    db.kidsTestQuestion.findMany({ where: { approvedAt: { not: null } }, orderBy: [{ step: "asc" }, { position: "asc" }] }),
    db.studentProfile.findMany({
      where: { teacher: { userId: session.user.id }, isActive: true, archivedAt: null },
      select: { id: true, firstName: true, lastName: true, isKid: true, kidAge: true, schoolGrade: true },
      orderBy: { firstName: "asc" },
    }),
  ])

  const steps: KidsShowStep[] = []
  for (const q of byPart(rows).sort((a, b) => a.step - b.step)) {
    const group = asKidsGroup(q.ageGroup)
    if (!group) continue
    const found = steps.find((s) => s.group === group && s.step === q.step)
    if (found) found.tasks.push(toKidsTask(q))
    else steps.push({ group, step: q.step, tasks: [toKidsTask(q)] })
  }
  const picked = students.find((s) => s.id === student)

  return (
    <KidsTestShow
      steps={steps}
      students={students.map((s) => ({ id: s.id, name: [s.firstName, s.lastName].filter(Boolean).join(" ") }))}
      studentId={picked?.id}
      preset={picked ? presetFor(picked) : null}
    />
  )
}
