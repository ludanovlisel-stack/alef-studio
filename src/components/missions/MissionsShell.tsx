"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { signOut } from "next-auth/react"
import { LogOut } from "lucide-react"
import { SceneBackdrop } from "@/components/brand/SceneBackdrop"
import { cn } from "@/lib/utils"
import "@/app/cabinet-sea.css"
import "./missions-sea.css"

/** A calm, app-like frame for children of 9–12: no adult menu and no toddler tone */
export function MissionsShell({ firstName, children }: { firstName: string; children: React.ReactNode }) {
  const inMission = /\/missions\/[^/]+/.test(usePathname() ?? "")
  return (
    // The route lies on the evening sea of the home page under its archipelago; a mission keeps its own calm frame
    <div className={cn("relative min-h-dvh", !inMission && "lx-cab-sea")}>
      {inMission ? (
        <SceneBackdrop variant="lesson" />
      ) : (
        <>
          <div className="lx-cab-sea-bg" aria-hidden="true" />
          <div className="lx-mis-sky" aria-hidden="true" />
        </>
      )}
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
