"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { preload } from "react-dom"
import { signOut } from "next-auth/react"
import { LogOut } from "lucide-react"
import { SeaHtml } from "@/components/layout/SeaHtml"
import { cn } from "@/lib/utils"
import "@/app/cabinet-sea.css"
import "./kids-sky.css"

/** A calm, friendly frame for young children: no adult menu, just the lessons and a way out */
export function KidsShell({ firstName, children }: { firstName: string; children: React.ReactNode }) {
  // Inside a lesson the scene goes soft, so the pictures and letters stay the clearest thing on screen
  const inLesson = /\/kids\/[^/]+/.test(usePathname() ?? "")
  // The sky is a CSS background, which the browser finds only after the styles: asking for it in the page head lets
  // it come with the page. Normal priority: the first island is what a child waits for (audit 12.12.2026)
  preload("/kids/sky.webp", { as: "image", imageSrcSet: "/kids/sky.webp 1x, /kids/sky@2x.webp 2x" })
  return (
    // The map lies under a day sky over the sea (the teacher's reference); in a lesson the same sky goes soft and dark,
    // with the sea glass of the cabinets
    <div className={cn("lx-cab-sea relative isolate min-h-dvh [&:has(.lx-play)>header]:hidden", !inLesson && "lx-kids")}>
      {inLesson && <SeaHtml />}
      {inLesson && <div className="lx-cab-sea-bg" aria-hidden="true" />}
      <div className="lx-kid-sky" data-lesson={inLesson ? "" : undefined} aria-hidden="true" />
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 pt-4 sm:px-6">
        <Link href="/student/kids" className="lx-glass flex items-center gap-2.5 rounded-full py-1.5 pe-5 ps-1.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[linear-gradient(160deg,#fbe2b8,#e2ad6c)] font-hebrew text-title text-[#3a230e]">א</span>
          <span className="text-lead font-semibold text-lx-text">Привет, {firstName}!</span>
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
