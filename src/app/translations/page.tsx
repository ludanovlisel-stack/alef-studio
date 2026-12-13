import Link from "next/link"
import { ArrowLeft, CheckCircle2, FileText, GraduationCap, HeartPulse, MessageCircle, Scale } from "lucide-react"
import { Logo } from "@/components/brand/Logo"
import { SceneBackdrop } from "@/components/brand/SceneBackdrop"
import { InquiryForm } from "@/components/home/InquiryForm"
import { JsonLd, pageMeta } from "@/lib/seo"
import { SITE_URL } from "@/lib/site"
import { waLink } from "@/lib/whatsapp"
import { db } from "@/server/db"

// The teacher's WhatsApp is read from her profile, so the page is built on request
export const dynamic = "force-dynamic"

export const metadata = pageMeta({
  title: "Перевод документов с иврита на русский и на иврит — LexIvrit",
  description: "Перевожу личные документы, дипломы, медицинские и юридические документы с иврита на русский и с русского на иврит. Пришлите фото документа — назову цену и срок.",
  path: "/translations",
})

// Everything here must be true of the service today: what she translates, no notarisation, the price on request
const DOCS = [
  { title: "Личные документы", text: "Свидетельства о рождении и браке, паспорта, справки", Icon: FileText },
  { title: "Образование", text: "Дипломы, аттестаты, приложения с оценками", Icon: GraduationCap },
  { title: "Медицина", text: "Выписки, заключения врачей, результаты анализов", Icon: HeartPulse },
  { title: "Деловые и юридические", text: "Договоры, доверенности, судебные документы", Icon: Scale },
] as const

const STEPS = [
  "Пришлите фото или скан документа в WhatsApp — или оставьте заявку ниже, я напишу вам сама.",
  "Я посмотрю документ и назову цену и срок: они зависят от объёма и сложности текста.",
  "Делаю перевод и присылаю его вам.",
] as const

const WA_TEXT = "Здравствуйте! Хочу заказать перевод документа."

function serviceJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: "Перевод документов с иврита на русский и с русского на иврит",
    serviceType: "Перевод документов",
    url: `${SITE_URL}/translations`,
    provider: { "@id": `${SITE_URL}/about#teacher` },
    areaServed: "IL",
    availableLanguage: ["ru", "he"],
  }
}

export default async function TranslationsPage({ searchParams }: { searchParams: Promise<{ submitted?: string; error?: string }> }) {
  const { submitted, error } = await searchParams
  const teacher = await db.teacherProfile.findFirst({
    where: { isDemo: false },
    orderBy: { user: { createdAt: "asc" } },
    select: { whatsapp: true },
  }).catch(() => null)
  const whatsapp = teacher?.whatsapp?.replace(/\D/g, "") || null

  return (
    <div className="relative min-h-dvh text-lx-text">
      <JsonLd data={serviceJsonLd()} />
      <SceneBackdrop variant="app" />
      <header className="relative z-10 flex items-center justify-between px-4 py-4 sm:px-8 sm:py-6">
        <Logo />
        <Link href="/" className="lx-btn-ghost inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm">
          <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" /> На главную
        </Link>
      </header>
      <main className="relative z-10 mx-auto max-w-[820px] space-y-6 px-4 pb-16 sm:px-8">
        <article className="lx-glass lx-rim p-6 sm:p-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.32em] text-lx-sand">LexIvrit · Переводы</p>
          <h1 className="mt-2 text-h2 leading-tight text-lx-text sm:text-[44px]">Перевод документов с иврита и на иврит</h1>
          <p className="mt-4 text-[16.5px] leading-relaxed text-lx-muted">
            Перевожу документы с иврита на русский и с русского на иврит. Меня зовут Лисэль, я{" "}
            <Link href="/about" className="text-lx-sand underline underline-offset-2 hover:text-lx-text">преподаватель иврита и переводчик</Link>, живу в Израиле.
          </p>

          <h2 className="mt-9 mb-4 text-[26px] text-lx-text">Что я перевожу</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {DOCS.map(({ title, text, Icon }) => (
              <li key={title} className="flex gap-3 rounded-card border border-lx-cream/14 bg-lx-cream/[0.04] p-4">
                <Icon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-lx-sand" />
                <div>
                  <p className="font-semibold text-lx-text">{title}</p>
                  <p className="mt-1 text-small leading-relaxed text-lx-muted">{text}</p>
                </div>
              </li>
            ))}
          </ul>

          <h2 className="mt-9 mb-4 text-[26px] text-lx-text">Как заказать перевод</h2>
          <ol className="space-y-3">
            {STEPS.map((s, i) => (
              <li key={s} className="flex gap-3 text-[15.5px] leading-relaxed text-lx-muted">
                <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-lx-sand/60 text-small font-semibold text-lx-sand">{i + 1}</span>
                <span className="pt-0.5">{s}</span>
              </li>
            ))}
          </ol>

          <h2 className="mt-9 mb-3 text-[26px] text-lx-text">Цена и заверение</h2>
          <div className="space-y-3 text-[15.5px] leading-relaxed text-lx-muted">
            <p>Цена зависит от объёма и сложности документа: пришлите фото — и я назову цену и срок до начала работы.</p>
            <p>Я делаю перевод без нотариального заверения. Если документ нужен для учреждения, заранее уточните там, требуется ли нотариально заверенный перевод.</p>
          </div>
        </article>

        <section id="order" aria-labelledby="order-title" className="lx-glass lx-rim scroll-mt-6 p-6 sm:p-10">
          <h2 id="order-title" className="text-[30px] leading-tight text-lx-text">Заказать перевод</h2>
          {(submitted || error) && (
            <p role="status" className={`mt-5 flex items-start gap-3 rounded-card border px-4 py-3 text-body ${submitted ? "border-success/45 bg-success/8" : "border-danger/50 bg-danger/8"}`}>
              {submitted ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-lx-success" /> : <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-lx-coral" />}
              {submitted
                ? "Спасибо! Заявка отправлена — я напишу вам, чтобы уточнить документ, цену и срок."
                : error === "validation" ? "Укажите имя и способ связи, чтобы отправить заявку."
                : error === "rate" ? "С этого устройства уже отправлено несколько заявок. Если нужно что-то добавить — напишите, пожалуйста, в WhatsApp." : "Не получилось отправить заявку. Попробуйте ещё раз или напишите в WhatsApp."}
            </p>
          )}
          {whatsapp && (
            <div className="mt-5">
              <a
                href={waLink(whatsapp, WA_TEXT)}
                target="_blank"
                rel="noopener noreferrer"
                className="lx-btn-ghost inline-flex min-h-12 items-center gap-2 rounded-full px-5 text-body"
              >
                <MessageCircle aria-hidden="true" className="h-5 w-5 text-lx-sand" /> Написать в WhatsApp и прислать фото
              </a>
              <p className="mt-6 text-small text-lx-muted">или оставьте заявку — я напишу вам сама:</p>
            </div>
          )}
          <div className="mt-5">
            <InquiryForm idPrefix="tr" returnTo="/translations" kind="translation" />
          </div>
        </section>
      </main>
    </div>
  )
}
