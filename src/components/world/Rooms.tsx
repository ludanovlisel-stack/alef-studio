"use client"

import Image from "next/image"
import Link from "next/link"
import {
  ArrowRight, Check, CheckCircle2, ChevronRight, CircleAlert, ClipboardCheck, Coffee, KeyRound, Layers, LogIn,
  MessagesSquare, NotebookPen, PlayCircle, Route, Sparkles, TrendingUp, type LucideIcon,
} from "lucide-react"
import { InquiryForm } from "@/components/home/InquiryForm"
import type { InquiryOutcome } from "./Reception"

/** The texts of the rooms come from the home page, so the island and the page always say the same */
export type WorldContent = {
  platform: ReadonlyArray<{ title: string; text: string }>
  steps: ReadonlyArray<{ step: string; title: string; desc: string }>
  faq: ReadonlyArray<{ q: string; a: string }>
  teacher: { about: ReadonlyArray<string>; facts: ReadonlyArray<readonly [string, string]> }
}

type Go = () => void

/** A link that is also a camera trip: an ordinary link without JavaScript or with a modifier key */
function RoomLink({ href, go, className = "jw-btn", children, label }: { href: string; go: Go; className?: string; children: React.ReactNode; label?: string }) {
  return (
    <Link
      className={className}
      href={href}
      aria-label={label}
      onClick={(e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        go()
      }}
    >
      {children}
    </Link>
  )
}

// the same icons as on the home page, in the same order
const FEATURE_ICONS: readonly LucideIcon[] = [Route, PlayCircle, Layers, Sparkles, ClipboardCheck, TrendingUp, NotebookPen, MessagesSquare]

/** The library: the learning platform */
export function PlatformRoom({ features, onCafe, onTrial }: { features: WorldContent["platform"]; onCafe: Go; onTrial: Go }) {
  return (
    <>
      <h1 id="jw-library-title" className="jw-shop-title" tabIndex={-1}>Образовательная платформа</h1>
      <p className="jw-shop-lead">Все уроки, материалы, задания и прогресс — в одном месте. Продолжайте обучение между занятиями в удобном темпе.</p>
      <ul className="jw-feats">
        {features.map((f, i) => {
          const Icon = FEATURE_ICONS[i] ?? Sparkles
          return (
            <li key={f.title}>
              <Icon aria-hidden="true" strokeWidth={1.5} />
              <b>{f.title}</b>
              <span>{f.text}</span>
            </li>
          )
        })}
      </ul>
      <div className="jw-shop-foot">
        <RoomLink href="/try" go={onCafe}><Coffee aria-hidden="true" /> Попробовать урок в кафе</RoomLink>
        <RoomLink href="/trial" go={onTrial} className="jw-link">Бесплатное пробное занятие</RoomLink>
      </div>
    </>
  )
}

/** The lesson room: how the lessons go */
export function HowRoom({ steps, onCafe, onTrial }: { steps: WorldContent["steps"]; onCafe: Go; onTrial: Go }) {
  return (
    <>
      <h1 id="jw-lessons-title" className="jw-shop-title" tabIndex={-1}>Как проходят занятия</h1>
      <p className="jw-shop-lead">Индивидуально, онлайн по видеосвязи, 60 минут. Сколько раз в неделю — решаете вы.</p>
      <ol className="jw-how">
        {steps.map((s, i) => (
          <li key={s.title}>
            <span lang="he" className="jw-how-mark" aria-hidden="true">{s.step}</span>
            <div>
              <h3><span className="sr-only">Шаг {i + 1}. </span>{s.title}</h3>
              <p>{s.desc}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="jw-shop-foot">
        <RoomLink href="/trial" go={onTrial}>Записаться на пробное <ArrowRight aria-hidden="true" /></RoomLink>
        <RoomLink href="/try" go={onCafe} className="jw-link">или попробовать урок в кафе</RoomLink>
      </div>
    </>
  )
}

/** The teacher's study: her real portrait and her own words */
export function TeacherRoom({ teacher, onTrial }: { teacher: WorldContent["teacher"]; onTrial: Go }) {
  return (
    <>
      <div className="jw-teacher-head">
        <span className="jw-portrait">
          <Image src="/teacher-lisel-round.jpg" alt="Лисэль — преподаватель иврита и основательница студии LexIvrit" fill sizes="132px" />
        </span>
        <div>
          <h1 id="jw-teacher-title" className="jw-shop-title" tabIndex={-1}>Знакомьтесь, Лисэль</h1>
          <p className="jw-teacher-role">Преподаватель иврита, <Link href="/translations" className="underline underline-offset-2">переводчик</Link> и создатель студии LexIvrit.</p>
        </div>
      </div>
      <div className="jw-prose">
        {teacher.about.map((p) => <p key={p}>{p}</p>)}
      </div>
      <ul className="jw-facts">
        {teacher.facts.map(([t, d]) => (
          <li key={t}><b>{t}</b><span>{d}</span></li>
        ))}
      </ul>
      <div className="jw-shop-foot">
        <RoomLink href="/trial" go={onTrial}>Познакомиться на пробном занятии <ArrowRight aria-hidden="true" /></RoomLink>
      </div>
    </>
  )
}

/** The lounge with the sea view: questions and answers */
export function FaqRoom({ faq, onTrial }: { faq: WorldContent["faq"]; onTrial: Go }) {
  return (
    <>
      <h1 id="jw-lounge-title" className="jw-shop-title" tabIndex={-1}>Частые вопросы</h1>
      <p className="jw-shop-lead">Не нашли ответ? Напишите — отвечу лично.</p>
      <ul className="jw-courses">
        {faq.map((f) => (
          <li key={f.q}>
            <details className="jw-course" name="jw-faq">
              <summary>
                <span className="jw-course-name jw-faq-q">{f.q}</span>
                <ChevronRight aria-hidden="true" />
              </summary>
              <div className="jw-course-body"><p>{f.a}</p></div>
            </details>
          </li>
        ))}
      </ul>
      <div className="jw-shop-foot">
        <span>Остался вопрос?</span>
        <RoomLink href="/trial" go={onTrial}>Написать преподавателю</RoomLink>
      </div>
    </>
  )
}

/** The personal study: the way into the student's cabinet */
export function CabinetRoom({ onTrial }: { onTrial: Go }) {
  return (
    <>
      <h1 id="jw-study-title" className="jw-shop-title" tabIndex={-1}>Личный кабинет</h1>
      <p className="jw-shop-lead">Ваше учебное пространство: уроки, домашние задания, словарь, практика и прогресс.</p>
      <ul className="jw-trial jw-trial-wide">
        {["Уроки и материалы", "Домашние задания", "Личный словарь", "Практика и прогресс"].map((t) => (
          <li key={t}><Check aria-hidden="true" /> {t}</li>
        ))}
      </ul>
      <div className="jw-cabinet-go">
        <Link className="jw-btn jw-btn-big" href="/login"><LogIn aria-hidden="true" /> Войти в кабинет</Link>
        <Link className="jw-link" href="/forgot-password"><KeyRound aria-hidden="true" /> Забыли пароль?</Link>
      </div>
      <div className="jw-shop-foot">
        <span>Нет аккаунта? Обратитесь к преподавателю.</span>
        <RoomLink href="/trial" go={onTrial} className="jw-link">Записаться на пробное занятие</RoomLink>
      </div>
    </>
  )
}

const OUTCOME: Record<string, string> = {
  sent: "Спасибо! Заявка отправлена — я свяжусь с вами в течение дня.",
  validation: "Укажите имя и способ связи, чтобы отправить заявку.",
  rate: "С этого устройства уже отправлено несколько заявок. Если нужно что-то добавить — напишите, пожалуйста, в мессенджер.",
  server: "Не получилось отправить заявку. Попробуйте ещё раз или напишите в мессенджер.",
}

const TRIAL = ["45 минут онлайн", "Знакомство и определение уровня", "Цели и план занятий", "Ни к чему не обязывает"]

/**
 * The room for signing up and getting acquainted: the free trial lesson form.
 * The form is the site's own: it is sent to /api/inquiry as before and comes back here with its outcome.
 */
export function TrialRoom({ inquiry }: { inquiry: InquiryOutcome }) {
  const sent = inquiry === "sent"
  const message = inquiry ? OUTCOME[inquiry] ?? OUTCOME.server : null
  return (
    <>
      <h1 id="jw-booking-title" className="jw-shop-title" tabIndex={-1}>Бесплатное пробное занятие</h1>
      <p className="jw-shop-lead">Познакомимся, определим уровень и составим план. Оставьте контакт — я напишу вам сама.</p>
      <ul className="jw-trial">
        {TRIAL.map((t) => <li key={t}><Check aria-hidden="true" /> {t}</li>)}
      </ul>
      {message && (
        <p role="status" className="jw-outcome" data-ok={sent ? "" : undefined}>
          {sent ? <CheckCircle2 aria-hidden="true" /> : <CircleAlert aria-hidden="true" />}
          {message}
        </p>
      )}
      {!sent && (
        <div className="jw-form">
          <InquiryForm idPrefix="trl" returnTo="/trial" />
        </div>
      )}
    </>
  )
}

// Everything here must be true of the service today: Russian ↔ Hebrew, no notarisation, the price after a look at the document
const TRANSLATION_DOCS: ReadonlyArray<readonly [string, string]> = [
  ["Личные документы", "Свидетельства о рождении и браке, паспорта, справки"],
  ["Образование", "Дипломы, аттестаты, приложения с оценками"],
  ["Медицина", "Выписки, заключения врачей, результаты анализов"],
  ["Деловые и юридические", "Договоры, доверенности, судебные документы"],
]
const TRANSLATION_STEPS = [
  "Пришлите фото или скан документа",
  "Я назову цену и срок",
  "Делаю перевод и присылаю вам",
]

/** Translations: the teacher's study again, with what she translates and the order form */
export function TranslationsRoom({ inquiry }: { inquiry: InquiryOutcome }) {
  const sent = inquiry === "sent"
  const message = inquiry ? OUTCOME[inquiry] ?? OUTCOME.server : null
  return (
    <>
      <h1 id="jw-translations-title" className="jw-shop-title" tabIndex={-1}>Перевод документов</h1>
      <p className="jw-shop-lead">С иврита на русский и с русского на иврит. Перевожу сама — я преподаватель иврита и переводчик, живу в Израиле.</p>
      <ul className="jw-facts">
        {TRANSLATION_DOCS.map(([t, d]) => (
          <li key={t}><b>{t}</b><span>{d}</span></li>
        ))}
      </ul>
      <ul className="jw-trial">
        {TRANSLATION_STEPS.map((t) => <li key={t}><Check aria-hidden="true" /> {t}</li>)}
      </ul>
      <div className="jw-prose" style={{ marginTop: "0.9em" }}>
        <p>Цена зависит от объёма и сложности документа — назову её по фото, до начала работы. Перевод без нотариального заверения: если документ нужен для учреждения, заранее уточните там, требуется ли нотариальный перевод.</p>
      </div>
      {message && (
        <p role="status" className="jw-outcome" data-ok={sent ? "" : undefined}>
          {sent ? <CheckCircle2 aria-hidden="true" /> : <CircleAlert aria-hidden="true" />}
          {message}
        </p>
      )}
      {!sent && (
        <>
          <div className="jw-shop-foot">
            <span>Быстрее всего — прислать фото:</span>
            <a className="jw-btn" href="/api/contact/whatsapp" target="_blank" rel="noopener noreferrer">
              Написать в WhatsApp <ArrowRight aria-hidden="true" />
            </a>
          </div>
          <div className="jw-form">
            <InquiryForm idPrefix="trn" returnTo="/translations" kind="translation" />
          </div>
        </>
      )}
    </>
  )
}
