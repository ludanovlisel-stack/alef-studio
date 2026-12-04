"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState } from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { navFor, isActivePath, isMessagesItem, type NavItem, type Role } from "./nav-config"
import type { Locale } from "./use-locale"

/** The labelled glass menu on the left of the cabinets */
export function SideNav({ role, locale, yaelPrep, school, unread = 0 }: {
  role: Role
  locale: Locale
  yaelPrep?: boolean
  school?: boolean
  unread?: number
}) {
  const pathname = usePathname()
  const nav = navFor(role, { yaelPrep, school })
  const t = (ru: string, he: string) => (locale === "he" ? he : ru)
  const secondaryActive = nav.secondary.some((i) => isActivePath(pathname, i.href))
  // The other sections fold away for the teacher, whose menu is long; they open by themselves when one is current
  const foldable = nav.secondary.length > 4
  const [moreOpen, setMoreOpen] = useState(false)
  const showMore = !foldable || moreOpen || secondaryActive

  const item = (i: NavItem) => (
    <NavLink key={i.href} item={i} active={isActivePath(pathname, i.href)} label={locale === "he" ? i.labelHe : i.label} badge={isMessagesItem(i.href) ? unread : 0} />
  )

  return (
    <nav aria-label={t("Основная навигация", "ניווט ראשי")} className="lx-glass lx-rim flex flex-col gap-0.5 p-2.5">
      {nav.primary.map(item)}

      {nav.secondary.length > 0 && (
        <>
          <div className="mx-3 my-2 h-px bg-[linear-gradient(90deg,transparent,rgba(246,230,204,0.25),transparent)]" />
          {foldable && (
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={showMore}
              className="flex min-h-10 items-center justify-between rounded-2xl px-3.5 text-[12px] font-semibold uppercase tracking-[0.14em] text-lx-sand/90 hover:text-lx-sand"
            >
              {t("Другие разделы", "עוד")}
              <ChevronDown className={cn("h-4 w-4 transition-transform", showMore && "rotate-180")} />
            </button>
          )}
          {showMore && nav.secondary.map(item)}
        </>
      )}

      <div className="mx-3 my-2 h-px bg-[linear-gradient(90deg,transparent,rgba(246,230,204,0.25),transparent)]" />
      {nav.notifications && item(nav.notifications)}
      {item(nav.settings)}
    </nav>
  )
}

function NavLink({ item, active, label, badge }: { item: NavItem; active: boolean; label: string; badge: number }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex min-h-11 items-center gap-3 rounded-2xl px-3.5 py-2 text-[14.5px] transition-[background-color,color,box-shadow] duration-150",
        active
          ? "lx-btn-sand font-medium"
          : "text-lx-text/90 hover:bg-[rgba(246,230,204,0.08)] hover:text-lx-text",
      )}
    >
      <item.icon className={cn("h-[20px] w-[20px] shrink-0", active ? "text-lx-on-sand" : "text-lx-sand")} strokeWidth={1.5} />
      <span className="min-w-0 flex-1 leading-tight">{label}</span>
      {badge > 0 && (
        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#f9dcae,#d9a26a)] px-1.5 text-[11px] font-bold text-lx-on-sand shadow-[0_0_10px_rgba(223,189,145,0.6)]">
          {badge > 99 ? "99+" : badge}
        </span>
      )}
    </Link>
  )
}
