import { NextResponse } from "next/server"
import { getEmberSections } from "@/server/services/ember-settings"

// How Little Ember looks and behaves in each section: public (no personal data), never cached, so a teacher's change
// reaches every student on their next page
export async function GET() {
  const sections = await getEmberSections()
  return NextResponse.json({ sections }, { headers: { "Cache-Control": "no-store" } })
}
