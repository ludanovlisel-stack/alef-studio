"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Menu, UserRound, X } from "lucide-react"

/** All the sections of the page, the cabinet and the trial lesson: a panel that opens under the top of the glass */
export function GlassMenu({ sections }: { sections: ReadonlyArray<{ href: string; label: string }> }) {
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
        className="gj-iconbtn"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="gj-menu"
        aria-label={open ? "Закрыть меню" : "Открыть меню разделов"}
      >
        {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
      </button>
      {open && (
        <nav ref={panel} id="gj-menu" className="gj-menu" aria-label="Разделы сайта">
          <ul>
            <li>
              <Link href="/login" onClick={() => setOpen(false)}>
                <UserRound aria-hidden="true" width={20} height={20} />
                Личный кабинет
              </Link>
            </li>
            {sections.map((s) => (
              <li key={s.href}>
                <a href={s.href} onClick={() => setOpen(false)}>{s.label}</a>
              </li>
            ))}
            <li>
              <a href="#contact" className="gj-menu-trial" onClick={() => setOpen(false)}>Бесплатное пробное занятие</a>
            </li>
          </ul>
        </nav>
      )}
    </>
  )
}
