export const dynamic = "force-dynamic"

import Link from "next/link"
import { redirect } from "next/navigation"
import { ChevronLeft } from "lucide-react"
import { auth } from "@/auth"
import { getEmberSections } from "@/server/services/ember-settings"
import { EmberControlPanel } from "@/components/ember/EmberControlPanel"

export const metadata = { title: "Управление Little Ember" }

/** «Управление Little Ember»: where and how the fox appears on the site (teachers only) */
export default async function EmberSettingsPage() {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")
  const sections = await getEmberSections()
  return (
    <div className="mx-auto max-w-6xl p-6">
      <Link href="/teacher/settings" className="mb-3 inline-flex min-h-10 items-center gap-1 text-small text-ink-2 hover:text-ink">
        <ChevronLeft className="size-4 rtl:-scale-x-100" /> Настройки
      </Link>
      <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Управление Little Ember</h1>
      <p className="mb-6 mt-1 max-w-2xl text-small text-muted-foreground">
        Где и как лисичка появляется на сайте. Изменения видны в предпросмотре сразу, а ученикам — после нажатия «Сохранить».
      </p>
      <EmberControlPanel initial={sections} />
    </div>
  )
}
