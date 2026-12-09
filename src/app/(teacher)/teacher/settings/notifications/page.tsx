export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ArrowLeft } from "lucide-react"
import { TelegramNotifications } from "@/components/settings/TelegramNotifications"

export const metadata = { title: "Уведомления" }

export default async function TeacherNotificationsPage() {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <Link href="/teacher/settings">
          <Button variant="ghost" size="sm" className="-ms-2 mb-3">
            <ArrowLeft className="w-4 h-4 me-2 rtl:-scale-x-100" />
            Назад
          </Button>
        </Link>
        <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Уведомления</h1>
        <p className="text-small text-muted-foreground mt-1">Что происходит на сайте — сразу в вашем Telegram</p>
      </div>

      <TelegramNotifications role="teacher" />

      <p className="text-label text-muted-foreground mt-4">
        Ученики могут подключить уведомления у себя в «Настройках»: им приходят ваши ответы в переписке,
        новые и проверенные домашние задания и напоминания об уроках.
      </p>
    </div>
  )
}
