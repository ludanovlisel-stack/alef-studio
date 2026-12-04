export const dynamic = "force-dynamic"

import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { listYaelTests } from "@/server/services/yael"
import { ShowYael } from "@/components/yael/ShowYael"

export const metadata = { title: "Урок YAEL" }

// «Провести урок онлайн»: the YAEL preparation lesson on the shared screen. Only the teacher opens it
// (the right answers are in the page); nothing is saved.
export default async function ShowYaelPage({ searchParams }: { searchParams: Promise<{ test?: string }> }) {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")
  const { test } = await searchParams
  const tests = (await listYaelTests())
    .filter((t) => t.content.sections.length > 0)
    // Tests the students see come first
    .sort((a, b) => Number(b.isActive) - Number(a.isActive))
    .map((t) => ({ id: t.id, title: t.title, isActive: t.isActive, content: t.content }))
  const initial = test && tests.some((t) => t.id === test) ? test : null
  return <ShowYael tests={tests} initialTestId={initial} />
}
