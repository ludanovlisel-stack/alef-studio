"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { signOut } from "next-auth/react"
import { useEffect, useRef, useState } from "react"
import { Grip, LogOut, PanelLeft } from "lucide-react"
import { cn } from "@/lib/utils"
import { navFor, isActivePath, isMessagesItem, type NavItem, type Role } from "./nav-config"
import { UnreadBadge } from "./use-unread"
import type { Locale } from "./use-locale"

interface Props {
  role: Role
  displayName?: string
  locale: Locale
  onLocaleChange: (l: Locale) => void
  hasSidebar: boolean
  /** Students preparing for YAEL see the practice exams */
  yaelPrep?: boolean
  school?: boolean
  sidebarOpen: boolean
  onToggleSidebar: () => void
  /** Unread messages, shown on the messages icon */
  unread?: number
}

const railBtn =
  "ds-press relative flex h-11 w-11 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ink/40 [@media(max-height:780px)]:h-10 [@media(max-height:780px)]:w-10"

function RailLink({ item, active, locale, badge = 0 }: { item: NavItem; active: boolean; locale: Locale; badge?: number }) {
  const label = locale === "he" ? item.labelHe : item.label
  return (
    <Link
      href={item.href}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={cn(railBtn, "group", active ? "bg-ink text-white" : "text-ink-2 hover:bg-surface hover:text-ink")}
    >
      <item.icon className="h-[19px] w-[19px]" strokeWidth={1.75} />
      <UnreadBadge count={badge} />
      <Tooltip label={label} />
    </Link>
  )
}

function Tooltip({ label }: { label: string }) {
  return (
    <span
      role="tooltip"
      className="pointer-events-none absolute start-[calc(100%+10px)] top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-full bg-ink px-3 py-1.5 text-xs font-medium text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
    >
      {label}
    </span>
  )
}

export function IconRail({ role, yaelPrep, school, displayName, locale, onLocaleChange, hasSidebar, sidebarOpen, onToggleSidebar, unread = 0 }: Props) {
  const pathname = usePathname()
  const nav = navFor(role, { yaelPrep, school })
  // A menu stays open only on the page where it was opened, so navigation closes it
  const [menu, setMenu] = useState<{ which: "more" | "user"; path: string } | null>(null)
  const openMenu = menu?.path === pathname ? menu.which : null
  const moreOpen = openMenu === "more"
  const userOpen = openMenu === "user"
  const toggle = (which: "more" | "user") => setMenu(openMenu === which ? null : { which, path: pathname })
  const railRef = useRef<HTMLElement>(null)
  const t = (ru: string, he: string) => (locale === "he" ? he : ru)

  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (railRef.current && !railRef.current.contains(e.target as Node)) setMenu(null)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMenu(null)
    }
    document.addEventListener("mousedown", onDown)
    document.addEventListener("keydown", onKey)
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey) }
  }, [])

  const secondaryActive = nav.secondary.some((i) => isActivePath(pathname, i.href))

  return (
    <nav
      ref={railRef}
      aria-label={t("Основная навигация", "ניווט ראשי")}
      className="shell-rail relative hidden h-full w-[76px] flex-col items-center border-e border-line/70 bg-shell py-5 md:flex [@media(max-height:780px)]:py-3"
    >
      <Link
        href={`/${role}`}
        aria-label={t("Алеф · Студия иврита", "אלף · סטודיו לעברית")}
        className="rail-logo mb-6 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink text-white [@media(max-height:780px)]:mb-3"
      >
        <span className="font-hebrew text-xl leading-none">א</span>
      </Link>

      <div className="rail-group flex flex-1 flex-col items-center justify-center gap-2.5 [@media(max-height:860px)]:gap-1">
        {hasSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarOpen ? t("Скрыть панель программы", "הסתר לוח") : t("Показать панель программы", "הצג לוח")}
            aria-pressed={sidebarOpen}
            className={cn(railBtn, "group mb-1 bg-surface/70 text-ink-2 hover:text-ink")}
          >
            <PanelLeft className="h-[18px] w-[18px]" strokeWidth={1.75} />
            <Tooltip label={sidebarOpen ? t("Скрыть панель", "הסתר לוח") : t("Показать панель", "הצג לוח")} />
          </button>
        )}
        {nav.primary.map((item) => (
          <RailLink key={item.href} item={item} active={isActivePath(pathname, item.href)} locale={locale} badge={isMessagesItem(item.href) ? unread : 0} />
        ))}
        {nav.secondary.length > 0 && (
          <div className="relative">
            <button
              type="button"
              aria-label={t("Другие разделы", "עוד")}
              aria-expanded={moreOpen}
              onClick={() => toggle("more")}
              className={cn(railBtn, "group", secondaryActive || moreOpen ? "bg-ink text-white" : "text-ink-2 hover:bg-surface hover:text-ink")}
            >
              <Grip className="h-[19px] w-[19px]" strokeWidth={1.75} />
              {!moreOpen && <Tooltip label={t("Другие разделы", "עוד")} />}
            </button>
            {moreOpen && (
              <div className="absolute start-[calc(100%+12px)] top-1/2 z-50 w-60 -translate-y-1/2 rounded-2xl bg-surface p-2 shadow-[0_12px_32px_-8px_rgba(46,35,65,0.25)]">
                {nav.secondary.map((item) => {
                  const active = isActivePath(pathname, item.href)
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
                        active ? "bg-ink text-white" : "text-ink hover:bg-neutral-soft",
                      )}
                    >
                      <item.icon className="h-4 w-4" strokeWidth={1.75} />
                      {locale === "he" ? item.labelHe : item.label}
                    </Link>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="rail-bottom mt-4 flex flex-col items-center gap-2.5">
        {nav.notifications && (
          <RailLink item={nav.notifications} active={isActivePath(pathname, nav.notifications.href)} locale={locale} />
        )}
        <RailLink item={nav.settings} active={isActivePath(pathname, nav.settings.href)} locale={locale} />
        <div className="relative">
          <button
            type="button"
            aria-label={t("Профиль", "פרופיל")}
            aria-expanded={userOpen}
            onClick={() => toggle("user")}
            className="ds-press flex h-11 w-11 items-center justify-center rounded-full bg-course text-sm font-semibold text-ink outline-none ring-2 ring-white focus-visible:ring-ink/40"
          >
            {(displayName ?? "?").trim()[0]?.toUpperCase()}
          </button>
          {userOpen && (
            <div className="absolute bottom-0 start-[calc(100%+12px)] z-50 w-60 rounded-2xl bg-surface p-3 shadow-[0_12px_32px_-8px_rgba(46,35,65,0.25)]">
              <p className="truncate text-sm font-medium text-ink">{displayName ?? t("Пользователь", "משתמש")}</p>
              <p className="mb-3 text-xs text-ink-3">{role === "teacher" ? t("Преподаватель", "מורה") : t("Ученик", "תלמיד")}</p>
              <div className="mb-2 flex gap-1 rounded-full bg-neutral-soft p-1" role="group" aria-label={t("Язык интерфейса", "שפת ממשק")}>
                {(["ru", "he"] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => onLocaleChange(l)}
                    aria-pressed={locale === l}
                    className={cn("flex-1 rounded-full py-1.5 text-xs font-medium transition-colors", locale === l ? "bg-ink text-white" : "text-ink-2 hover:text-ink")}
                  >
                    {l === "ru" ? "Русский" : "עברית"}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="flex w-full items-center gap-2 rounded-xl px-2 py-2 text-sm text-ink hover:bg-neutral-soft"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.75} />
                {t("Выйти", "יציאה")}
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  )
}
