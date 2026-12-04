export const dynamic = "force-dynamic"

import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { User, GraduationCap, Shield, Phone, MessageCircle, Globe, Mail } from "lucide-react"
import { getLevelLabel } from "@/lib/utils"
import { ChangePasswordForm } from "@/components/student/ChangePasswordForm"
import { TelegramNotifications } from "@/components/settings/TelegramNotifications"

export const metadata = { title: "Настройки" }

export default async function StudentSettingsPage() {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const student = await db.studentProfile.findUnique({
    where: { userId: session.user.id },
    include: {
      user: { select: { email: true, name: true } },
    },
  })
  if (!student) redirect("/student/setup")

  const teacher = await db.teacherProfile.findUnique({
    where: { id: student.teacherId },
    include: { user: { select: { name: true, email: true } } },
  })

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Настройки</h1>
        <p className="text-sm text-muted-foreground mt-1">{student.user.email}</p>
      </div>

      {/* Profile card */}
      <div className="bg-card border border-border rounded-xl p-5 mb-4">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <User className="w-5 h-5 text-primary" />
          </div>
          <h2 className="font-semibold">Мой профиль</h2>
        </div>
        <div className="space-y-3 text-sm">
          <div className="flex justify-between py-2 border-b border-border">
            <span className="text-muted-foreground">Имя</span>
            <span className="font-medium">{student.firstName} {student.lastName}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-border">
            <span className="text-muted-foreground">Email</span>
            <span className="font-medium">{student.user.email}</span>
          </div>
          {student.phone && (
            <div className="flex justify-between py-2 border-b border-border">
              <span className="text-muted-foreground">Телефон</span>
              <span className="font-medium">{student.phone}</span>
            </div>
          )}
          {student.telegram && (
            <div className="flex justify-between py-2 border-b border-border">
              <span className="text-muted-foreground">Telegram</span>
              <span className="font-medium">{student.telegram}</span>
            </div>
          )}
          <div className="flex justify-between py-2 border-b border-border">
            <span className="text-muted-foreground">Родной язык</span>
            <span className="font-medium">{student.nativeLanguage === "ru" ? "Русский" : student.nativeLanguage}</span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-muted-foreground">Аккаунт с</span>
            <span className="font-medium">
              {new Date(student.enrolledAt).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" })}
            </span>
          </div>
        </div>
      </div>

      {/* Level card */}
      <div className="bg-card border border-border rounded-xl p-5 mb-4">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center">
            <GraduationCap className="w-5 h-5 text-violet-600 dark:text-violet-400" />
          </div>
          <h2 className="font-semibold">Уровень иврита</h2>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Текущий уровень</span>
          <span className="font-semibold text-primary">{getLevelLabel(student.currentLevel, "ru")}</span>
        </div>
        {student.goals && (
          <div className="mt-3 pt-3 border-t border-border">
            <p className="text-xs text-muted-foreground mb-1">Цели обучения</p>
            <p className="text-sm text-foreground">{student.goals}</p>
          </div>
        )}
      </div>

      {/* Teacher contact card */}
      {teacher && (
        <div className="bg-card border border-border rounded-xl p-5 mb-4">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center">
              <MessageCircle className="w-5 h-5 text-violet-600 dark:text-violet-400" />
            </div>
            <div>
              <h2 className="font-semibold">Связь с преподавателем</h2>
              <p className="text-xs text-muted-foreground">{teacher.user.name ?? teacher.user.email}</p>
            </div>
          </div>
          <div className="space-y-2">
            {teacher.phone && (
              <a
                href={`tel:${teacher.phone}`}
                className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors group"
              >
                <Phone className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className="text-sm font-medium group-hover:text-primary transition-colors">{teacher.phone}</span>
              </a>
            )}
            {teacher.telegram && (
              <a
                href={`https://t.me/${teacher.telegram.replace(/^@/, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors group"
              >
                <MessageCircle className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className="text-sm font-medium group-hover:text-primary transition-colors">
                  Telegram: {teacher.telegram.startsWith("@") ? teacher.telegram : `@${teacher.telegram}`}
                </span>
              </a>
            )}
            {teacher.whatsapp && (
              <a
                href={`https://wa.me/${teacher.whatsapp.replace(/\D/g, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors group"
              >
                <Phone className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className="text-sm font-medium group-hover:text-primary transition-colors">
                  WhatsApp: {teacher.whatsapp}
                </span>
              </a>
            )}
            {teacher.website && (
              <a
                href={teacher.website.startsWith("http") ? teacher.website : `https://${teacher.website}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors group"
              >
                <Globe className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className="text-sm font-medium group-hover:text-primary transition-colors">{teacher.website}</span>
              </a>
            )}
            {!teacher.phone && !teacher.telegram && !teacher.whatsapp && !teacher.website && (
              <div className="flex items-center gap-3 p-3">
                <Mail className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className="text-sm text-muted-foreground">
                  Преподаватель ещё не указал контакты. Напишите на: {teacher.user.email}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Notifications */}
      <div className="mb-4">
        <TelegramNotifications role="student" />
      </div>

      {/* Account security card */}
      <div className="bg-card border border-border rounded-xl p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
            <Shield className="w-5 h-5 text-green-600 dark:text-green-400" />
          </div>
          <h2 className="font-semibold">Безопасность</h2>
        </div>
        <ChangePasswordForm />
      </div>
    </div>
  )
}
