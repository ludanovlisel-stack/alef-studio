"use client"

import Link from "next/link"
import { signOut } from "next-auth/react"
import { LogOut } from "lucide-react"

/** A calm, friendly frame for young children: no adult menu, just the lessons and a way out */
export function KidsShell({ firstName, children }: { firstName: string; children: React.ReactNode }) {
  return (
    <div className="lx-classic min-h-dvh bg-gradient-to-b from-sky-100 via-amber-50 to-emerald-50">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 pt-4 sm:px-6">
        <Link href="/student/kids" className="flex items-center gap-2">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ink font-hebrew text-[22px] text-white">א</span>
          <span className="text-[18px] font-semibold text-ink">Привет, {firstName}! 👋</span>
        </Link>
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="ds-press inline-flex h-10 items-center gap-2 rounded-full bg-white/80 px-4 text-sm font-medium text-ink-2 shadow-sm hover:text-ink"
        >
          <LogOut className="h-4 w-4" /> Выйти
        </button>
      </header>
      <main>{children}</main>
    </div>
  )
}
