"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { signOut } from "next-auth/react"
import { useState } from "react"
import { Grip, LogOut, PanelLeft, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { navFor, isActivePath, isMessagesItem, type Role } from "./nav-config"
import { UnreadBadge } from "./use-unread"
import type { Locale } from "./use-locale"

interface Props {
  role: Role
  locale: Locale
  onLocaleChange: (l: Locale) => void
  hasSidebar: boolean
  /** Students preparing for YAEL see the practice exams */
  yaelPrep?: boolean
  school?: boolean
  onOpenSidebar: () => void
  /** Unread messages, shown on the messages item */
  unread?: number
}

export function MobileNav({ role, yaelPrep, school, locale, onLocaleChange, hasSidebar, onOpenSidebar, unread = 0 }: Props) {
  const pathname = usePathname()
  const nav = navFor(role, { yaelPrep, school })
  // The sheet belongs to the page it was opened on, so navigating closes it
  const [sheetPath, setSheetPath] = useState<string | null>(null)
  const sheet = sheetPath === pathname
  const setSheet = (open: boolean) => setSheetPath(open ? pathname : null)
  const t = (ru: string, he: string) => (locale === "he" ? he : ru)
  const bar = nav.primary.slice(0, 4)
  const rest = [...nav.primary.slice(4), ...nav.secondary, nav.settings]

  return (
    <>
      <nav
        aria-label={t("Основная навигация", "ניווט ראשי")}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-[rgba(4,31,36,0.92)] px-2 pb-[max(env(safe-area-inset-bottom),6px)] pt-1.5 backdrop-blur-xl lg:hidden"
      >
        <ul className="flex items-center justify-around">
          {bar.map((item) => {
            const active = isActivePath(pathname, item.href)
            const label = locale === "he" ? item.labelHe : item.label
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-label={label}
                  aria-current={active ? "page" : undefined}
                  className={cn("relative flex h-11 w-11 items-center justify-center rounded-full transition-colors", active ? "bg-ink text-white" : "text-ink-2")}
                >
                  <item.icon className="h-5 w-5" strokeWidth={1.75} />
                  <UnreadBadge count={isMessagesItem(item.href) ? unread : 0} />
                </Link>
              </li>
            )
          })}
          <li>
            <button
              type="button"
              onClick={() => setSheet(true)}
              aria-label={t("Ещё", "עוד")}
              className="relative flex h-11 w-11 items-center justify-center rounded-full text-ink-2"
            >
              <Grip className="h-5 w-5" strokeWidth={1.75} />
              <UnreadBadge count={rest.some((i) => isMessagesItem(i.href)) ? unread : 0} />
            </button>
          </li>
        </ul>
      </nav>

      {sheet && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t("Все разделы", "כל האזורים")}>
          <button type="button" aria-label={t("Закрыть", "סגור")} className="absolute inset-0 bg-[rgba(2,16,19,0.6)]" onClick={() => setSheet(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[80dvh] overflow-y-auto rounded-t-[24px] bg-shell p-4 pb-[max(env(safe-area-inset-bottom),16px)]">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-lg font-medium tracking-[-0.02em]">{t("Разделы", "אזורים")}</p>
              <button type="button" onClick={() => setSheet(false)} aria-label={t("Закрыть", "סגור")} className="flex h-11 w-11 items-center justify-center rounded-full bg-surface">
                <X className="h-4 w-4" />
              </button>
            </div>
            {hasSidebar && (
              <button
                type="button"
                onClick={() => { setSheet(false); onOpenSidebar() }}
                className="mb-2 flex w-full items-center gap-3 rounded-2xl bg-course px-4 py-3 text-sm font-medium"
              >
                <PanelLeft className="h-4 w-4" strokeWidth={1.75} />
                {role === "teacher" ? t("Ученики и уроки", "תלמידים ושיעורים") : t("Моя программа", "התוכנית שלי")}
              </button>
            )}
            <ul className="grid grid-cols-2 gap-2">
              {rest.map((item) => {
                const active = isActivePath(pathname, item.href)
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={cn("flex min-h-11 items-center gap-2.5 rounded-2xl px-3 py-3 text-sm", active ? "bg-ink text-white" : "bg-surface text-ink")}
                    >
                      <item.icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      <span className="truncate">{locale === "he" ? item.labelHe : item.label}</span>
                      {isMessagesItem(item.href) && unread > 0 && (
                        <span className="ms-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-semibold text-white">{unread}</span>
                      )}
                    </Link>
                  </li>
                )
              })}
            </ul>
            <div className="mt-3 flex gap-2">
              <div className="flex flex-1 gap-1 rounded-full bg-surface p-1">
                {(["ru", "he"] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => onLocaleChange(l)}
                    aria-pressed={locale === l}
                    className={cn("flex-1 rounded-full py-2 text-xs font-medium", locale === l ? "bg-ink text-white" : "text-ink-2")}
                  >
                    {l === "ru" ? "Русский" : "עברית"}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="flex h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.75} />
                {t("Выйти", "יציאה")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
