"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { signOut } from "next-auth/react"
import { useEffect, useRef, useState } from "react"
import { Bell, ChevronDown, Globe, LogOut, PanelLeft, Settings } from "lucide-react"
import { cn } from "@/lib/utils"
import { Logo } from "@/components/brand/Logo"
import { isActivePath, NAV, type Role } from "./nav-config"
import { UnreadBadge } from "./use-unread"
import type { Locale } from "./use-locale"

/** The few destinations a person reaches for most, in the glass pill at the top */
const QUICK: Record<Role, string[]> = {
  student: ["/student", "/student/lessons", "/student/practice", "/student/calendar", "/student/materials"],
  teacher: ["/teacher", "/teacher/students", "/teacher/lessons", "/teacher/calendar", "/teacher/materials"],
}

const SHORT: Record<string, { ru: string; he: string }> = {
  "/student": { ru: "Мой кабинет", he: "האזור שלי" },
  "/teacher": { ru: "Пространство", he: "סביבת עבודה" },
}

interface Props {
  role: Role
  displayName?: string
  locale: Locale
  onLocaleChange: (l: Locale) => void
  unread: number
  hasSidebar: boolean
  sidebarOpen: boolean
  onToggleSidebar: () => void
}

export function TopBar({ role, displayName, locale, onLocaleChange, unread, hasSidebar, sidebarOpen, onToggleSidebar }: Props) {
  const pathname = usePathname()
  const t = (ru: string, he: string) => (locale === "he" ? he : ru)
  const all = [...NAV[role].primary, ...NAV[role].secondary]
  const quick = QUICK[role].map((href) => all.find((i) => i.href === href)).filter((i): i is NonNullable<typeof i> => !!i)
  const [menu, setMenu] = useState<{ which: "user" | "lang"; path: string } | null>(null)
  const open = menu?.path === pathname ? menu.which : null
  const toggle = (which: "user" | "lang") => setMenu(open === which ? null : { which, path: pathname })
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setMenu(null) }
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(null) }
    document.addEventListener("mousedown", onDown)
    document.addEventListener("keydown", onKey)
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey) }
  }, [])

  const name = displayName ?? t("Пользователь", "משתמש")
  const firstName = name.split(" ")[0]
  const messagesHref = `/${role}/messages`

  return (
    <header className="relative z-40 flex h-[72px] items-center gap-3 px-3 sm:px-5 lg:h-[84px] lg:px-7" ref={ref}>
      <Logo href={`/${role}`} className="shrink-0" />

      <nav aria-label={t("Быстрые разделы", "קיצורים")} className="lx-glass-public mx-auto hidden items-center gap-1 rounded-full p-1.5 xl:flex">
        {quick.map((item) => {
          const active = isActivePath(pathname, item.href)
          const label = SHORT[item.href]?.[locale] ?? (locale === "he" ? item.labelHe : item.label)
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "rounded-full px-4 py-2 text-[14px] transition-colors",
                active ? "bg-[rgba(246,230,204,0.14)] text-lx-text shadow-[inset_0_0_0_1px_rgba(246,230,204,0.35),0_0_14px_rgba(223,189,145,0.25)]" : "text-lx-muted hover:text-lx-text",
              )}
            >
              {label}
            </Link>
          )
        })}
      </nav>

      <div className="ms-auto flex items-center gap-1.5 sm:gap-2.5 xl:ms-0">
        {hasSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-pressed={sidebarOpen}
            className="lx-btn-ghost hidden h-11 items-center gap-2 rounded-full px-4 text-sm md:inline-flex"
          >
            <PanelLeft className="h-4 w-4" strokeWidth={1.75} />
            <span className="hidden lg:inline">{role === "teacher" ? t("Ученики и уроки", "תלמידים ושיעורים") : t("Моя программа", "התוכנית שלי")}</span>
          </button>
        )}

        <div className="relative hidden sm:block">
          <button
            type="button"
            onClick={() => toggle("lang")}
            aria-expanded={open === "lang"}
            aria-label={t("Язык интерфейса", "שפת ממשק")}
            className="lx-btn-ghost inline-flex h-11 items-center gap-2 rounded-full px-3.5 text-sm"
          >
            <Globe className="h-[18px] w-[18px]" strokeWidth={1.6} />
            {locale.toUpperCase()}
            <ChevronDown className="h-3.5 w-3.5 opacity-70" />
          </button>
          {open === "lang" && (
            <div className="lx-glass absolute end-0 top-[calc(100%+8px)] w-40 p-1.5">
              {(["ru", "he"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => { onLocaleChange(l); setMenu(null) }}
                  aria-pressed={locale === l}
                  className={cn("flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm", locale === l ? "bg-[rgba(246,230,204,0.12)] text-lx-text" : "text-lx-muted hover:text-lx-text")}
                >
                  {l === "ru" ? "Русский" : "עברית"}
                  <span className="text-xs opacity-70">{l.toUpperCase()}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <Link
          href={messagesHref}
          aria-label={unread ? t(`Сообщения: непрочитанных ${unread}`, `הודעות: ${unread}`) : t("Сообщения", "הודעות")}
          className="lx-btn-ghost relative inline-flex h-11 w-11 items-center justify-center rounded-full"
        >
          <Bell className="h-[19px] w-[19px]" strokeWidth={1.6} />
          <UnreadBadge count={unread} />
        </Link>

        <div className="relative">
          <button
            type="button"
            onClick={() => toggle("user")}
            aria-expanded={open === "user"}
            aria-label={t("Профиль и выход", "פרופיל")}
            className="lx-btn-ghost inline-flex h-11 items-center gap-2 rounded-full ps-1 pe-2 sm:pe-3.5"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[radial-gradient(circle_at_30%_30%,#f6e6cc,#c99f6c)] text-sm font-semibold text-lx-on-sand shadow-[0_0_0_2px_rgba(246,230,204,0.35)]">
              {name.trim()[0]?.toUpperCase() ?? "?"}
            </span>
            <span className="hidden max-w-[10ch] truncate text-sm sm:inline">{firstName}</span>
            <ChevronDown className="hidden h-3.5 w-3.5 opacity-70 sm:block" />
          </button>
          {open === "user" && (
            <div className="lx-glass absolute end-0 top-[calc(100%+8px)] w-64 p-3">
              <p className="truncate text-sm font-medium text-lx-text">{name}</p>
              <p className="mb-3 text-xs text-lx-muted">{role === "teacher" ? t("Преподаватель", "מורה") : t("Ученик", "תלמיד")}</p>
              <div className="mb-2 flex gap-1 rounded-full bg-[rgba(246,230,204,0.08)] p-1 sm:hidden" role="group" aria-label={t("Язык интерфейса", "שפת ממשק")}>
                {(["ru", "he"] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => onLocaleChange(l)}
                    aria-pressed={locale === l}
                    className={cn("flex-1 rounded-full py-1.5 text-xs font-medium", locale === l ? "lx-btn-sand" : "text-lx-muted")}
                  >
                    {l === "ru" ? "Русский" : "עברית"}
                  </button>
                ))}
              </div>
              <Link href={NAV[role].settings.href} className="flex items-center gap-2 rounded-xl px-2 py-2 text-sm text-lx-text hover:bg-[rgba(246,230,204,0.08)]">
                <Settings className="h-4 w-4" strokeWidth={1.75} /> {t("Настройки", "הגדרות")}
              </Link>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="flex w-full items-center gap-2 rounded-xl px-2 py-2 text-sm text-lx-text hover:bg-[rgba(246,230,204,0.08)]"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.75} /> {t("Выйти", "יציאה")}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
