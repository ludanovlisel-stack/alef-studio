"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { signOut } from "next-auth/react"
import { LogOut } from "lucide-react"
import { SeaHtml } from "@/components/layout/SeaHtml"
import "@/app/cabinet-sea.css"
import "./missions-sea.css"
import { MissionsNameContext } from "./MissionsHome"

/** A calm, app-like frame for children of 9–12: no adult menu and no toddler tone */
export function MissionsShell({ firstName, children }: { firstName: string; children: React.ReactNode }) {
  const inMission = /\/missions\/[^/]+/.test(usePathname() ?? "")
  // The cabinet itself (MissionsHome) draws its scene and its bar; a mission keeps the calm frame with a small header
  if (!inMission) return (
    <MissionsNameContext.Provider value={firstName}>
      <div className="lx-cab-sea lx-mis-root relative min-h-dvh">
        <main>{children}</main>
      </div>
    </MissionsNameContext.Provider>
  )
  return (
    // A mission sits in the cabinet's sea, with the study room soft and dark behind it, like an adult's lesson
    <div className="lx-cab-sea relative isolate min-h-dvh [&:has(.lx-play)>header]:hidden">
      <SeaHtml />
      <div className="lx-cab-sea-bg" aria-hidden="true" />
      <div className="lx-cab-room" data-focus="" aria-hidden="true" />
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 pt-4 sm:px-6">
        <Link href="/student/missions" className="lx-glass flex items-center gap-2.5 rounded-2xl py-1.5 pe-4 ps-1.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[linear-gradient(160deg,#fbe2b8,#e2ad6c)] font-hebrew text-[20px] text-[#3a230e]">א</span>
          <span className="leading-tight">
            <span className="block text-[15px] font-semibold text-lx-text">{firstName}</span>
            <span className="block text-xs text-lx-muted">Путешествие по Израилю</span>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="ds-press lx-btn-ghost inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-medium"
        >
          <LogOut className="h-4 w-4" /> Выйти
        </button>
      </header>
      <main>{children}</main>
    </div>
  )
}
