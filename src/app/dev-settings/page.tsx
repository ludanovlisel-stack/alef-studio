export const dynamic = "force-dynamic"

import { AppShell } from "@/components/layout/AppShell"
import { redirect } from "next/navigation"
import { db } from "@/server/db"
import { User, GraduationCap, Shield, Phone, MessageCircle, Globe, Mail, Settings } from "lucide-react"
import { getLevelLabel } from "@/lib/utils"
import { ChangePasswordForm } from "@/components/student/ChangePasswordForm"
import { TelegramNotifications } from "@/components/settings/TelegramNotifications"


export default async function StudentSettingsPage() {
  const demo = await db.studentProfile.findFirst({ where: { isKid: false, archivedAt: null, lessonAssignments: { some: { status: "COMPLETED" } } }, orderBy: [{ teacher: { isDemo: "desc" } }], select: { userId: true } })
  const session = { user: { id: demo!.userId, role: "STUDENT" } }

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

  return (<AppShell role="student" displayName="Демо">
    <div className="mx-auto max-w-3xl px-5 py-6 sm:px-8 sm:py-8">
      <header className="mb-6 flex items-center gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[rgba(246,230,204,0.25)] bg-[rgba(4,31,36,0.45)]">
          <Settings className="h-7 w-7 text-lx-sand drop-shadow-[0_0_8px_rgba(223,189,145,0.4)]" strokeWidth={1.4} />
        </span>
        <div className="min-w-0">
          <h1 className="text-[36px] leading-tight text-lx-text sm:text-[42px]">Настройки</h1>
          <p className="mt-1.5 truncate text-sm text-lx-muted">{student.user.email}</p>
        </div>
      </header>

      {/* Profile card */}
      <div className="lx-glass lx-rim p-5 sm:p-6 mb-4">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-11 h-11 shrink-0 rounded-2xl border border-[rgba(246,230,204,0.25)] bg-[rgba(4,31,36,0.5)] flex items-center justify-center">
            <User className="w-5 h-5 text-lx-sand" strokeWidth={1.5} />
          </div>
          <h2 className="text-[24px] font-normal leading-tight text-lx-text">Мой профиль</h2>
        </div>
        <div className="space-y-3 text-sm">
          <div className="flex justify-between py-2 border-b border-[rgba(246,230,204,0.1)]">
            <span className="text-lx-muted">Имя</span>
            <span className="font-medium text-lx-text text-end">{student.firstName} {student.lastName}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-[rgba(246,230,204,0.1)]">
            <span className="text-lx-muted">Email</span>
            <span className="font-medium text-lx-text text-end">{student.user.email}</span>
          </div>
          {student.phone && (
            <div className="flex justify-between py-2 border-b border-[rgba(246,230,204,0.1)]">
              <span className="text-lx-muted">Телефон</span>
              <span className="font-medium text-lx-text text-end">{student.phone}</span>
            </div>
          )}
          {student.telegram && (
            <div className="flex justify-between py-2 border-b border-[rgba(246,230,204,0.1)]">
              <span className="text-lx-muted">Telegram</span>
              <span className="font-medium text-lx-text text-end">{student.telegram}</span>
            </div>
          )}
          <div className="flex justify-between py-2 border-b border-[rgba(246,230,204,0.1)]">
            <span className="text-lx-muted">Родной язык</span>
            <span className="font-medium text-lx-text text-end">{student.nativeLanguage === "ru" ? "Русский" : student.nativeLanguage}</span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-lx-muted">Аккаунт с</span>
            <span className="font-medium text-lx-text text-end">
              {new Date(student.enrolledAt).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" })}
            </span>
          </div>
        </div>
      </div>

      {/* Level card */}
      <div className="lx-glass lx-rim p-5 sm:p-6 mb-4">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-11 h-11 shrink-0 rounded-2xl border border-[rgba(246,230,204,0.25)] bg-[rgba(4,31,36,0.5)] flex items-center justify-center">
            <GraduationCap className="w-5 h-5 text-lx-sand" strokeWidth={1.5} />
          </div>
          <h2 className="text-[24px] font-normal leading-tight text-lx-text">Уровень иврита</h2>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm text-lx-muted">Текущий уровень</span>
          <span className="font-display text-[22px] font-semibold text-lx-sand">{getLevelLabel(student.currentLevel, "ru")}</span>
        </div>
        {student.goals && (
          <div className="mt-3 pt-3 border-t border-[rgba(246,230,204,0.1)]">
            <p className="text-xs text-lx-muted mb-1">Цели обучения</p>
            <p className="text-sm text-lx-text">{student.goals}</p>
          </div>
        )}
      </div>

      {/* Teacher contact card */}
      {teacher && (
        <div className="lx-glass lx-rim p-5 sm:p-6 mb-4">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 shrink-0 rounded-2xl border border-[rgba(246,230,204,0.25)] bg-[rgba(4,31,36,0.5)] flex items-center justify-center">
              <MessageCircle className="w-5 h-5 text-lx-sand" strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="text-[24px] font-normal leading-tight text-lx-text">Связь с преподавателем</h2>
              <p className="text-xs text-lx-muted">{teacher.user.name ?? teacher.user.email}</p>
            </div>
          </div>
          <div className="space-y-2">
            {teacher.phone && (
              <a
                href={`tel:${teacher.phone}`}
                className="flex items-center gap-3 p-3 rounded-[14px] text-lx-text hover:bg-[rgba(246,230,204,0.06)] transition-colors group"
              >
                <Phone className="w-4 h-4 text-lx-muted shrink-0" />
                <span className="text-sm font-medium group-hover:text-lx-sand transition-colors">{teacher.phone}</span>
              </a>
            )}
            {teacher.telegram && (
              <a
                href={`https://t.me/${teacher.telegram.replace(/^@/, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 p-3 rounded-[14px] text-lx-text hover:bg-[rgba(246,230,204,0.06)] transition-colors group"
              >
                <MessageCircle className="w-4 h-4 text-lx-muted shrink-0" />
                <span className="text-sm font-medium group-hover:text-lx-sand transition-colors">
                  Telegram: {teacher.telegram.startsWith("@") ? teacher.telegram : `@${teacher.telegram}`}
                </span>
              </a>
            )}
            {teacher.whatsapp && (
              <a
                href={`https://wa.me/${teacher.whatsapp.replace(/\D/g, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 p-3 rounded-[14px] text-lx-text hover:bg-[rgba(246,230,204,0.06)] transition-colors group"
              >
                <Phone className="w-4 h-4 text-lx-muted shrink-0" />
                <span className="text-sm font-medium group-hover:text-lx-sand transition-colors">
                  WhatsApp: {teacher.whatsapp}
                </span>
              </a>
            )}
            {teacher.website && (
              <a
                href={teacher.website.startsWith("http") ? teacher.website : `https://${teacher.website}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 p-3 rounded-[14px] text-lx-text hover:bg-[rgba(246,230,204,0.06)] transition-colors group"
              >
                <Globe className="w-4 h-4 text-lx-muted shrink-0" />
                <span className="text-sm font-medium group-hover:text-lx-sand transition-colors">{teacher.website}</span>
              </a>
            )}
            {!teacher.phone && !teacher.telegram && !teacher.whatsapp && !teacher.website && (
              <div className="flex items-center gap-3 p-3">
                <Mail className="w-4 h-4 text-lx-muted shrink-0" />
                <span className="text-sm text-lx-muted">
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
      <div className="lx-glass lx-rim p-5 sm:p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-11 h-11 shrink-0 rounded-2xl border border-[rgba(246,230,204,0.25)] bg-[rgba(4,31,36,0.5)] flex items-center justify-center">
            <Shield className="w-5 h-5 text-lx-sand" strokeWidth={1.5} />
          </div>
          <h2 className="text-[24px] font-normal leading-tight text-lx-text">Безопасность</h2>
        </div>
        <ChangePasswordForm />
      </div>
    </div></AppShell>
  )
}
