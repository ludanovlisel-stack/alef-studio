"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

const TABS = [
  { href: "/teacher/marketing", label: "Обзор" },
  { href: "/teacher/marketing/posts", label: "Публикации" },
  { href: "/teacher/marketing/calendar", label: "Календарь" },
  { href: "/teacher/marketing/chat", label: "ИИ-маркетолог" },
  { href: "/teacher/marketing/prospects", label: "Запросы" },
  { href: "/teacher/marketing/venues", label: "Площадки" },
  { href: "/teacher/marketing/log", label: "Журнал" },
  { href: "/teacher/marketing/settings", label: "Настройки" },
]

export function MarketingTabs() {
  const path = usePathname()
  return (
    <nav className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1" aria-label="Разделы маркетинга">
      {TABS.map((t) => {
        const active = t.href === "/teacher/marketing" ? path === t.href : path.startsWith(t.href)
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`h-9 shrink-0 rounded-full px-4 text-sm font-medium inline-flex items-center ${active ? "lx-btn-sand" : "lx-btn-ghost"}`}
          >
            {t.label}
          </Link>
        )
      })}
    </nav>
  )
}
