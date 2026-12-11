export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import Link from "next/link"
import { ChevronRight, Cloud, User, Bell, Sparkles } from "lucide-react"
import { TesterAccess } from "@/components/settings/TesterAccess"
import { getTesterAccess } from "@/server/actions/tester"
import { isDemoTeacherUser } from "@/server/services/demo"

export default async function TeacherSettingsPage() {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } })
  // The tester's own cabinet does not manage testers
  const isDemo = await isDemoTeacherUser(session.user.id)
  const tester = isDemo ? null : await getTesterAccess()

  const sections = [
    {
      href: "/teacher/settings/profile",
      icon: User,
      title: "Профиль",
      description: "Имя, контакты, ставка",
    },
    {
      href: "/teacher/settings/drive",
      icon: Cloud,
      title: "Google Drive",
      description: "Синхронизация материалов из Drive",
    },
    {
      href: "/teacher/settings/notifications",
      icon: Bell,
      title: "Уведомления",
      description: "Email и push-уведомления",
    },
    {
      href: "/teacher/settings/ember",
      icon: Sparkles,
      title: "Little Ember",
      description: "Где и как лисичка появляется на сайте, её реакции, предпросмотр",
    },
  ]

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Настройки</h1>
        <p className="text-small text-muted-foreground mt-1">
          {session.user.email}
        </p>
      </div>

      <div className="space-y-2">
        {sections.map((s) => (
          <Link key={s.href} href={s.href}>
            <div className="flex items-center gap-4 p-4 bg-card border border-border rounded-card hover:border-primary/40 hover:shadow-sm transition-all group">
              <div className="w-10 h-10 rounded-card bg-primary/10 flex items-center justify-center shrink-0">
                <s.icon className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1">
                <p className="font-medium text-foreground">{s.title}</p>
                <p className="text-small text-muted-foreground">{s.description}</p>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors rtl:-scale-x-100" />
            </div>
          </Link>
        ))}
      </div>

      {!isDemo && <TesterAccess current={tester} />}
    </div>
  )
}
