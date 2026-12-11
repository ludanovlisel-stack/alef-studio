import Link from "next/link"
import { ArrowRight, BookOpen, ChevronRight, MapPin, PlayCircle, Tag, UserRound, SquareUserRound } from "lucide-react"
import { LogoMark } from "@/components/brand/Logo"
import { GlassMenu } from "./GlassMenu"
import { GlassFox } from "./GlassFox"
import "./glass-hero.css"

/** The sections in the glass: the same anchors as the rest of the page */
const TOP_NAV = [
  { href: "#courses", label: "Курсы", Icon: BookOpen },
  { href: "#teacher", label: "Преподаватель", Icon: UserRound },
  { href: "#prices", label: "Стоимость", Icon: Tag },
  { href: "/login", label: "Кабинет", Icon: SquareUserRound },
] as const

/** The three actions of the glass list, each with a miniature of its place in the city */
const ACTIONS = [
  { href: "#courses", label: "Выбрать курс", img: "/home/glass/thumb-gate.webp" },
  { href: "#try", label: "Попробовать урок", img: "/home/glass/thumb-cafe.webp" },
  { href: "#teacher", label: "Познакомиться с\u00a0Лисэль", img: "/home/glass/thumb-lisel.webp" },
] as const

/**
 * The first screen of the home page, «Glass Jerusalem»: the Old City island on its stone base, a pane of smoky
 * lilac glass rising from the back of the base with the navigation, the title and the three actions, the front
 * ledge with the free trial lesson, and Little Ember on the books by the studio's green door.
 * The picture is only the city (clean layers); every word and button here is a real element.
 */
export function GlassHero({ sections }: { sections: ReadonlyArray<{ href: string; label: string }> }) {
  return (
    <section className="gj-hero" aria-labelledby="gj-title">
      <div className="gj-stage">
        <div className="gj-scene">
          <span className="gj-shadow" aria-hidden="true" />
          {/* eslint-disable-next-line @next/next/no-img-element -- a layer of one composed picture, sized by the scene */}
          <img className="gj-cell gj-art gj-back" src="/home/glass/back.webp" alt="" width={1024} height={1536} fetchPriority="high" decoding="async" draggable={false} />
          <div className="gj-cell gj-glass" aria-hidden="true" />
          {/* eslint-disable-next-line @next/next/no-img-element -- the front buildings, over the lower edge of the glass */}
          <img className="gj-cell gj-art gj-front" src="/home/glass/front.webp" alt="" width={1024} height={1536} fetchPriority="high" decoding="async" draggable={false} />

          <div className="gj-cell gj-ui">
            <div className="gj-top">
              <Link href="/" className="gj-logo" aria-label="LexIvrit · Студия иврита — на главную">
                <LogoMark />
                <b>LexIvrit</b>
              </Link>
              <nav className="gj-nav" aria-label="Основные разделы">
                <ul>
                  {TOP_NAV.map(({ href, label, Icon }) => (
                    <li key={href}>
                      <Link href={href} aria-label={href === "/login" ? "Личный кабинет" : undefined}>
                        <Icon aria-hidden="true" />
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
              <Link href="/login" className="gj-iconbtn gj-cabinet-sm" aria-label="Личный кабинет" title="Личный кабинет">
                <SquareUserRound aria-hidden="true" />
              </Link>
              <GlassMenu sections={sections} />
            </div>

            <h1 id="gj-title" className="gj-title">
              Иврит для жизни{" "}
              <span className="gj-title-place">
                <MapPin aria-hidden="true" />в&nbsp;Израиле
              </span>
            </h1>

            <ul className="gj-list">
              {ACTIONS.map((a) => (
                <li key={a.href}>
                  <a className="gj-row" href={a.href}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- a 66 × 48 miniature */}
                    <img src={a.img} alt="" width={66} height={48} decoding="async" />
                    <span>{a.label}</span>
                    <ChevronRight aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* The front ledge on the edge of the base */}
          <div className="gj-ledge">
            <a className="gj-ledge-link" href="#how">
              <PlayCircle aria-hidden="true" />
              Как проходят занятия
            </a>
            <a className="gj-trial" href="#contact" data-paw>
              Бесплатное пробное занятие
              <ArrowRight aria-hidden="true" />
            </a>
          </div>

          <GlassFox />
        </div>
      </div>
    </section>
  )
}
