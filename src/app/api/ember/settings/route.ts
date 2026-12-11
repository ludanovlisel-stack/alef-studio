import { NextResponse } from "next/server"
import { getEmberSections } from "@/server/services/ember-settings"

// How Little Ember looks and behaves in each section: public (no personal data), cached briefly at the edge
export async function GET() {
  const sections = await getEmberSections()
  return NextResponse.json({ sections }, { headers: { "Cache-Control": "public, max-age=30, s-maxage=60, stale-while-revalidate=300" } })
}
