export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { isDemoTeacherUser } from "@/server/services/demo"
import { InquiryList } from "@/components/teacher/InquiryList"
import { stageOf } from "@/lib/marketing"

export const metadata = { title: "Заявки на пробный урок" }

export default async function InquiriesPage() {
  const session = await auth()
  if (session?.user?.role !== "TEACHER") redirect("/login")

  // Requests come from real people: the test cabinet does not see them
  const inquiries = (await isDemoTeacherUser(session.user.id)) ? [] : await db.inquiry.findMany({ orderBy: { createdAt: "desc" } })

  return (
    <InquiryList
      inquiries={inquiries.map((i) => ({
        id: i.id,
        name: i.name,
        email: i.email,
        phone: i.phone,
        contactMethod: i.contactMethod,
        message: i.message,
        goals: i.goals,
        status: i.status,
        note: i.note,
        createdAt: i.createdAt.toISOString(),
        stage: stageOf(i),
        source: i.source,
        utmCampaign: i.utmCampaign,
        trialAt: i.trialAt?.toISOString() ?? null,
      }))}
    />
  )
}
