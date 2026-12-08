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
        className="fixed inset-x-2 bottom-[max(env(safe-area-inset-bottom),8px)] z-40 rounded-[22px] border border-lx-cream/14 bg-lx-deep/92 p-1 shadow-[0_12px_32px_rgba(0,20,26,0.45)] backdrop-blur-xl lg:hidden"
      >
        <ul className="grid grid-cols-5 gap-1">
          {bar.map((item) => {
            const active = isActivePath(pathname, item.href)
            const label = item.short?.[locale] ?? (locale === "he" ? item.labelHe : item.label)
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "ds-press relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl px-0 py-1.5",
                    active ? "bg-lx-sand/16 text-lx-sand" : "text-ink-3 hover:text-ink",
                  )}
                >
                  <span className="relative">
                    <item.icon className="h-[22px] w-[22px]" strokeWidth={1.75} aria-hidden="true" />
                    <UnreadBadge count={isMessagesItem(item.href) ? unread : 0} />
                  </span>
                  <span className="max-w-full truncate text-[11px] font-semibold leading-tight tracking-[-0.01em]">{label}</span>
                </Link>
              </li>
            )
          })}
          <li>
            <button
              type="button"
              onClick={() => setSheet(true)}
              aria-haspopup="dialog"
              className="ds-press relative flex min-h-12 w-full flex-col items-center justify-center gap-0.5 rounded-2xl px-0 py-1.5 text-ink-3 hover:text-ink"
            >
              <span className="relative">
                <Grip className="h-[22px] w-[22px]" strokeWidth={1.75} aria-hidden="true" />
                <UnreadBadge count={rest.some((i) => isMessagesItem(i.href)) ? unread : 0} />
              </span>
              <span className="text-[11px] font-semibold leading-tight tracking-[-0.01em]">{t("Ещё", "עוד")}</span>
            </button>
          </li>
        </ul>
      </nav>

      {sheet && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t("Все разделы", "כל האזורים")}>
          <button type="button" aria-label={t("Закрыть", "סגור")} className="absolute inset-0 bg-[rgba(2,16,19,0.6)]" onClick={() => setSheet(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[80dvh] overflow-y-auto rounded-t-panel border-t border-lx-cream/14 bg-shell p-4 pb-[max(env(safe-area-inset-bottom),16px)] motion-safe:animate-[lx-sheet-in_var(--dur-base)_var(--ds-ease)]">
            <div className="mb-3 flex items-center justify-between">
              <p className="font-display text-h3 text-lx-text">{t("Разделы", "אזורים")}</p>
              <button type="button" onClick={() => setSheet(false)} aria-label={t("Закрыть", "סגור")} className="flex h-11 w-11 items-center justify-center rounded-full bg-surface">
                <X className="h-4 w-4" />
              </button>
            </div>
            {hasSidebar && (
              <button
                type="button"
                onClick={() => { setSheet(false); onOpenSidebar() }}
                className="ds-press mb-2 flex min-h-12 w-full items-center gap-3 rounded-card bg-lx-teal/35 px-4 py-3 text-small font-semibold text-ink"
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
                      aria-current={active ? "page" : undefined}
                      className={cn("ds-press flex min-h-12 items-center gap-2.5 rounded-card border px-3 py-3 text-small font-medium", active ? "border-lx-sand/40 bg-lx-sand/16 text-lx-sand" : "border-lx-cream/10 bg-lx-cream/6 text-ink hover:bg-lx-cream/10")}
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
              <div className="flex flex-1 gap-1 rounded-full border border-lx-cream/14 bg-lx-deep/55 p-1">
                {(["ru", "he"] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => onLocaleChange(l)}
                    aria-pressed={locale === l}
                    className={cn("ds-press min-h-10 flex-1 rounded-full text-small font-semibold", locale === l ? "bg-lx-panel text-ink" : "text-ink-2")}
                  >
                    {l === "ru" ? "Русский" : "עברית"}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="lx-btn-ghost ds-press flex h-12 items-center gap-2 rounded-full px-4 text-small font-semibold"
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
