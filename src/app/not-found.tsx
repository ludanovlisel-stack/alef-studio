import type { Metadata } from "next"
import Link from "next/link"

// The site's own «not found» page. Without it Next.js shows its default one, which paints the page white
// and leaves the cabinet's light text unreadable (audit 12.12.2026)
export const metadata: Metadata = { title: "Страница не найдена", robots: { index: false } }

export default function NotFound() {
  return (
    <section className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 py-16 text-center text-lx-text">
      <p className="text-small font-semibold uppercase tracking-[0.3em] text-lx-sand">Ошибка 404</p>
      <h1 className="font-display text-h2 sm:text-h1">Страница не найдена</h1>
      <p className="max-w-md text-lx-cream">Возможно, её удалили или в адресе есть опечатка.</p>
      <Link href="/" className="lx-btn-sand mt-2 inline-flex h-11 items-center rounded-full px-6 text-small font-semibold">
        На главную
      </Link>
    </section>
  )
}
