export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Bell, Mail, MessageSquare, Calendar } from "lucide-react"

export default async function TeacherNotificationsPage() {
  const session = await auth()
  if (!session?.user || session.user.role !== "TEACHER") redirect("/login")

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <Link href="/teacher/settings">
          <Button variant="ghost" size="sm" className="-ml-2 mb-3">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Назад
          </Button>
        </Link>
        <h1 className="text-2xl font-bold text-foreground">Уведомления</h1>
        <p className="text-sm text-muted-foreground mt-1">Управление оповещениями</p>
      </div>

      <div className="space-y-3">
        {[
          {
            icon: <Mail className="w-5 h-5 text-blue-600 dark:text-blue-400" />,
            bg: "bg-blue-100 dark:bg-blue-900/30",
            title: "Email-уведомления",
            description: "Получать уведомления на почту о сдаче домашних заданий",
          },
          {
            icon: <MessageSquare className="w-5 h-5 text-green-600 dark:text-green-400" />,
            bg: "bg-green-100 dark:bg-green-900/30",
            title: "Telegram-уведомления",
            description: "Оповещения в Telegram при активности учеников",
          },
          {
            icon: <Calendar className="w-5 h-5 text-violet-600 dark:text-violet-400" />,
            bg: "bg-violet-100 dark:bg-violet-900/30",
            title: "Напоминания об уроках",
            description: "Уведомление за 15 минут до запланированного урока",
          },
        ].map((item) => (
          <div key={item.title} className="bg-card border border-border rounded-xl p-4 flex items-start gap-4">
            <div className={`w-10 h-10 rounded-xl ${item.bg} flex items-center justify-center shrink-0`}>
              {item.icon}
            </div>
            <div className="flex-1">
              <p className="font-medium text-sm">{item.title}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{item.description}</p>
            </div>
            <span className="text-xs text-muted-foreground mt-1">Скоро</span>
          </div>
        ))}
      </div>

      <div className="mt-6 p-4 bg-muted/50 border border-border rounded-xl">
        <div className="flex items-center gap-2 mb-2">
          <Bell className="w-4 h-4 text-muted-foreground" />
          <p className="text-sm font-medium">Уведомления в разработке</p>
        </div>
        <p className="text-xs text-muted-foreground">
          Система уведомлений находится в разработке. В будущем вы сможете настраивать email и Telegram-уведомления.
        </p>
      </div>
    </div>
  )
}
