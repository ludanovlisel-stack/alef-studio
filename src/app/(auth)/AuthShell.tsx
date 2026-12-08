import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { Logo } from "@/components/brand/Logo"
import { SceneBackdrop } from "@/components/brand/SceneBackdrop"

/** The look of the sign-in page, for its neighbours: «Забыли пароль?» and the new-password page */
export function AuthShell({ eyebrow, title, subtitle, children }: { eyebrow: string; title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col">
      <SceneBackdrop variant="app" />
      <header className="flex items-center justify-between px-4 py-4 sm:px-8 sm:py-6">
        <Logo />
        <Link href="/login" className="lx-btn-ghost inline-flex h-11 items-center gap-2 rounded-full px-4 text-small font-medium">
          <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" /> Ко входу
        </Link>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-10 lg:justify-start lg:ps-[9vw]">
        <div className="lx-reveal w-full max-w-[440px]">
          <section className="lx-glass lx-rim p-6 sm:p-8">
            <p className="text-label font-semibold uppercase tracking-[0.32em] text-lx-sand">{eyebrow}</p>
            <h1 className="mt-2 text-h2 leading-tight text-lx-text">{title}</h1>
            {subtitle && <p className="mt-2 text-body text-lx-muted">{subtitle}</p>}
            <div className="mt-6">{children}</div>
          </section>
        </div>
      </main>
    </div>
  )
}
