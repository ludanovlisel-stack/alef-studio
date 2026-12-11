"use client"

import { useEffect, useRef, useState, type MouseEvent } from "react"
import Link from "next/link"
import { Menu, UserRound, X } from "lucide-react"

export type WorldLink = { href: string; label: string; onClick?: (e: MouseEvent<HTMLAnchorElement>) => void }

/** On a phone: all the places of the site in one panel under the top of the glass */
export function WorldMenu({ links }: { links: ReadonlyArray<WorldLink> }) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!open) return
    panel.current?.querySelector<HTMLElement>("a")?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); button.current?.focus() }
    }
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (!panel.current?.contains(t) && !button.current?.contains(t)) setOpen(false)
    }
    window.addEventListener("keydown", onKey)
    window.addEventListener("pointerdown", onDown)
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("pointerdown", onDown) }
  }, [open])

  return (
    <>
      <button
        ref={button}
        type="button"
        className="jw-iconbtn jw-phone-only"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="jw-menu"
        aria-label={open ? "Закрыть меню" : "Открыть меню"}
      >
        {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
      </button>
      {open && (
        <nav ref={panel} id="jw-menu" className="jw-menu" aria-label="Места сайта">
          <ul>
            {links.map((l) => (
              <li key={l.href}>
                <a href={l.href} onClick={(e) => { setOpen(false); l.onClick?.(e) }}>{l.label}</a>
              </li>
            ))}
            <li>
              <Link href="/login" onClick={() => setOpen(false)}>
                <UserRound aria-hidden="true" width={18} height={18} /> Личный кабинет
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </>
  )
}
