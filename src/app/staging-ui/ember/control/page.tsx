import { notFound } from "next/navigation"
import { emberStandOpen } from "../stand"
import { resolveAllEmberSections } from "@/lib/ember-settings"
import { EmberControlPanel } from "@/components/ember/EmberControlPanel"

export const dynamic = "force-dynamic"
export const metadata = { title: "Управление Little Ember — стенд", robots: { index: false, follow: false } }

/** Only on the test copy and the dev server: the teacher's «Управление Little Ember» panel, saving nothing */
export default function StagingEmberControl() {
  if (!emberStandOpen()) notFound()
  return (
    <main className="mx-auto max-w-6xl p-6">
      <h1 className="text-h2 text-lx-text">Управление Little Ember · стенд</h1>
      <p className="mb-6 mt-1 text-small text-lx-muted">Та же панель, что в кабинете преподавателя (Настройки → Little Ember), без сохранения.</p>
      <EmberControlPanel initial={resolveAllEmberSections(null)} demo />
    </main>
  )
}
