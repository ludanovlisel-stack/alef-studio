import { notFound } from "next/navigation"
import { emberStandOpen } from "./stand"
import { EmberLab } from "./EmberLab"

export const dynamic = "force-dynamic"
export const metadata = { title: "Little Ember — тестовый стенд", robots: { index: false, follow: false } }

/** Only on the test copy: the closed test stand of the 3D fox (never on the live site) */
export default function StagingEmberLab() {
  // Also on the local dev server (never in a production build of the live site)
  if (!emberStandOpen()) notFound()
  return <EmberLab />
}
