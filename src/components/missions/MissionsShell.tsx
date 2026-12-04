"use client"

import Link from "next/link"
import { signOut } from "next-auth/react"
import { LogOut } from "lucide-react"

/** A calm, app-like frame for children of 9–12: no adult menu and no toddler tone */
export function MissionsShell({ firstName, children }: { firstName: string; children: React.ReactNode }) {
  return (
    <div className="lx-classic min-h-dvh bg-gradient-to-b from-slate-100 to-sky-50">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 pt-4 sm:px-6">
        <Link href="/student/missions" className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 font-hebrew text-[20px] text-white">א</span>
          <span className="leading-tight">
            <span className="block text-[15px] font-semibold text-slate-900">{firstName}</span>
            <span className="block text-xs text-slate-500">Путешествие по Израилю</span>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="ds-press inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-medium text-slate-600 shadow-sm hover:text-slate-900"
        >
          <LogOut className="h-4 w-4" /> Выйти
        </button>
      </header>
      <main>{children}</main>
    </div>
  )
}
