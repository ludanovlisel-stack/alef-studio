"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { signOut } from "next-auth/react"
import { LogOut } from "lucide-react"
import { SceneBackdrop } from "@/components/brand/SceneBackdrop"

/** A calm, friendly frame for young children: no adult menu, just the lessons and a way out */
export function KidsShell({ firstName, children }: { firstName: string; children: React.ReactNode }) {
  // Inside a lesson the scene goes soft, so the pictures and letters stay the clearest thing on screen
  const inLesson = /\/kids\/[^/]+/.test(usePathname() ?? "")
  return (
    <div className="relative min-h-dvh">
      <SceneBackdrop variant={inLesson ? "lesson" : "app"} />
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 pt-4 sm:px-6">
        <Link href="/student/kids" className="lx-glass flex items-center gap-2.5 rounded-full py-1.5 pe-5 ps-1.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[linear-gradient(160deg,#f3d6a8,#c9995e)] font-hebrew text-[22px] text-[#1d3b39]">א</span>
          <span className="text-[18px] font-semibold text-lx-text">Привет, {firstName}! 👋</span>
        </Link>
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="ds-press lx-btn-ghost inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium"
        >
          <LogOut className="h-4 w-4" /> Выйти
        </button>
      </header>
      <main>{children}</main>
    </div>
  )
}
