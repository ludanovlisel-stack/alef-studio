"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Menu, UserRound, X } from "lucide-react"

/** The section links on phones and tablets: a button that opens a full-width panel under the header */
export function HomeMobileMenu({ items }: { items: Array<{ href: string; label: string }> }) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false) }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open])

  return (
    <div className="xl:hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="home-mobile-menu"
        aria-label={open ? "Закрыть меню" : "Открыть меню разделов"}
        className="flex h-11 w-11 items-center justify-center rounded-full border border-[rgba(245,233,213,0.22)] bg-[rgba(12,42,38,0.6)] text-lx-text backdrop-blur"
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>
      {open && (
        <nav
          id="home-mobile-menu"
          aria-label="Разделы сайта"
          className="absolute inset-x-3 top-[calc(100%+4px)] z-50 rounded-2xl border border-[rgba(245,233,213,0.16)] bg-[rgba(12,42,38,0.97)] p-2 shadow-[0_18px_48px_rgba(0,0,0,0.5)] backdrop-blur-xl"
        >
          {/* The cabinet first, so a student finds it at once */}
          <Link
            href="/login"
            className="mb-2 flex min-h-12 items-center gap-3 rounded-xl border border-[rgba(229,195,138,0.35)] bg-[rgba(229,195,138,0.08)] px-4 text-[16px] font-medium text-lx-text hover:bg-[rgba(229,195,138,0.14)]"
          >
            <UserRound className="h-5 w-5 shrink-0 text-[#E5C38A]" strokeWidth={1.7} aria-hidden="true" />
            Войти в личный кабинет
          </Link>
          <ul>
            {items.map((n) => (
              <li key={n.href}>
                <Link
                  href={n.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-12 items-center rounded-xl px-4 text-[16px] text-lx-text hover:bg-[rgba(245,233,213,0.07)]"
                >
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-2 grid gap-2 border-t border-[rgba(245,233,213,0.12)] p-2 pt-3">
            <Link href="#contact" onClick={() => setOpen(false)} className="lx-btn-sand flex h-12 items-center justify-center rounded-full text-[15px] font-semibold">
              Бесплатное пробное занятие
            </Link>
          </div>
        </nav>
      )}
    </div>
  )
}
