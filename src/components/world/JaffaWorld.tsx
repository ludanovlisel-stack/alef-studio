"use client"

import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react"
import { usePathname } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, ArrowRight, ChevronRight, SquareUserRound, Volume2, VolumeX } from "lucide-react"
import { LogoMark } from "@/components/brand/Logo"
import { WorldFox } from "./WorldFox"
import { WorldMenu, type WorldLink } from "./WorldMenu"
import { useSeaSound } from "./useSeaSound"
import "./world.css"

export type WorldCourse = { title: string; level: string; description: string; features: string[] }

type Place = "island" | "bookshop"
const placeOf = (path: string | null): Place => (path === "/courses" ? "bookshop" : "island")

/** Lanterns and lit windows of the picture (x, y, radius in picture pixels; flicker period) */
const GLOWS = [
  { x: 958, y: 318, r: 62, t: "4.1s" },
  { x: 1063, y: 338, r: 44, t: "5.3s" },
  { x: 757, y: 388, r: 46, t: "3.7s" },
  { x: 642, y: 372, r: 26, t: "4.6s" },
  { x: 1088, y: 470, r: 70, t: "6.2s" },
] as const

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** Everything but `keep` (and its ancestors) is made inert, so the keyboard stays in the open place */
function inertOthers(keep: HTMLElement): () => void {
  const touched: HTMLElement[] = []
  let node: HTMLElement | null = keep
  while (node && node !== document.body) {
    const parent: HTMLElement | null = node.parentElement
    if (!parent) break
    for (const sib of Array.from(parent.children) as HTMLElement[]) {
      if (sib !== node && !sib.inert && sib.tagName !== "SCRIPT") { sib.inert = true; touched.push(sib) }
    }
    node = parent
  }
  return () => touched.forEach((el) => { el.inert = false })
}

/**
 * The LexIvrit world, first part: the island at blue hour with its glass pane, and the bookshop.
 * «Курсы» takes the camera to the green door and through it, into the bookshop (address /courses);
 * «На остров», Esc or the browser's Back bring it out again. Direct links work both ways.
 * The picture layers are decoration only; every word, link and button is a real element.
 */
export function JaffaWorld({ courses }: { courses: ReadonlyArray<WorldCourse> }) {
  const pathname = usePathname()
  const target = placeOf(pathname)
  // what is on screen once the camera has arrived
  const [shown, setShown] = useState<Place>(target)
  const shownRef = useRef<Place>(target)
  // set at the click, before the address catches up, so the camera starts at once
  const [going, setGoing] = useState<Place | null>(null)
  const open = target === "bookshop" || shown === "bookshop" || going === "bookshop"

  const stage = useRef<HTMLElement>(null)
  const camera = useRef<HTMLDivElement>(null)
  const door = useRef<HTMLSpanElement>(null)
  const shop = useRef<HTMLDivElement>(null)
  const shopImg = useRef<HTMLImageElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const coursesLink = useRef<HTMLAnchorElement>(null)
  const zoom = useRef<{ origin: string; to: string } | null>(null)
  const pushed = useRef(false)
  const chain = useRef<Promise<void>>(Promise.resolve())

  const sound = useSeaSound(open)

  /* ---- the camera ---- */

  const fades = () => Array.from(stage.current?.querySelectorAll<HTMLElement>(".jw-glass, .jw-cta") ?? [])

  const measure = useCallback(() => {
    const cam = camera.current, d = door.current
    if (!cam || !d) return null
    cam.getAnimations().forEach((a) => a.cancel())
    const r = d.getBoundingClientRect(), c = cam.getBoundingClientRect()
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2
    const dx = window.innerWidth / 2 - cx, dy = window.innerHeight / 2 - cy
    return { origin: `${cx - c.left}px ${cy - c.top}px`, to: `translate(${dx}px, ${dy}px) scale(3.6)` }
  }, [])

  // The camera starts at once; the bookshop is mounted meanwhile and fades in when the door fills the screen
  const enter = useCallback(async () => {
    const cam = camera.current
    if (!cam) return
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior })
    const motion = !reducedMotion()
    const t0 = performance.now()
    const steps: Animation[] = []
    if (motion) {
      const z = (zoom.current = measure())
      if (z) {
        cam.style.transformOrigin = z.origin
        steps.push(cam.animate([{ transform: "none" }, { transform: z.to }], { duration: 1500, easing: "cubic-bezier(.55,0,.25,1)", fill: "forwards" }))
        steps.push(...fades().map((el) => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, fill: "forwards" })))
      }
    }
    setGoing("bookshop")
    for (let i = 0; i < 60 && !shop.current; i++) await nextFrame()
    const ov = shop.current, img = shopImg.current, pnl = panel.current
    if (!ov || !img || !pnl) return
    if (!motion) {
      await ov.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, fill: "both" }).finished
      return
    }
    const at = (ms: number) => Math.max(0, ms - (performance.now() - t0))
    steps.push(
      ov.animate([{ opacity: 0 }, { opacity: 1 }], { delay: at(860), duration: 640, easing: "ease-in-out", fill: "both" }),
      img.animate([{ transform: "scale(1)" }, { transform: "scale(1.05)" }], { delay: at(860), duration: 1300, easing: "cubic-bezier(.2,.6,.3,1)", fill: "backwards" }),
      pnl.animate([{ opacity: 0, transform: "translateY(24px) scale(.97)" }, { opacity: 1, transform: "none" }], { delay: at(1320), duration: 620, easing: "cubic-bezier(.2,.7,.2,1)", fill: "backwards" }),
    )
    await Promise.all(steps.map((a) => a.finished.catch(() => undefined)))
  }, [measure])

  const leave = useCallback(async () => {
    const cam = camera.current, ov = shop.current, img = shopImg.current, pnl = panel.current
    const done = () => {
      cam?.getAnimations().forEach((a) => a.cancel())
      fades().forEach((el) => el.getAnimations().forEach((a) => a.cancel()))
    }
    if (!cam || !ov || !img || !pnl) return done()
    if (reducedMotion()) {
      await ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: "forwards" }).finished
      return done()
    }
    // came straight to /courses: the camera starts at the door
    const z = zoom.current ?? measure()
    if (!z) return done()
    cam.style.transformOrigin = z.origin
    const easing = "cubic-bezier(.45,0,.2,1)"
    const steps = [
      pnl.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(14px) scale(.98)" }], { duration: 260, fill: "forwards" }),
      img.animate([{ transform: "scale(1.05)" }, { transform: "scale(1)" }], { duration: 760, easing, fill: "forwards" }),
      ov.animate([{ opacity: 1 }, { opacity: 0 }], { delay: 240, duration: 560, easing: "ease-in-out", fill: "forwards" }),
      cam.animate([{ transform: z.to }, { transform: "none" }], { delay: 220, duration: 1350, easing, fill: "forwards" }),
      ...fades().map((el) => el.animate([{ opacity: 0 }, { opacity: 1 }], { delay: 1050, duration: 520, fill: "both" })),
    ]
    await Promise.all(steps.map((a) => a.finished.catch(() => undefined)))
    done()
  }, [measure])

  // The camera makes one trip at a time; the address (links, Back, Forward) says where to
  const travel = useCallback((want: Place) => {
    chain.current = chain.current.then(async () => {
      if (want === shownRef.current) return
      if (want === "bookshop") {
        await enter()
        shownRef.current = "bookshop"
        setShown("bookshop")
        setGoing(null)
        panel.current?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true })
      } else {
        await leave()
        shownRef.current = "island"
        setShown("island")
        setGoing(null)
        // after the page under the bookshop wakes up
        await nextFrame(); await nextFrame()
        const hash = window.location.hash.slice(1)
        const goal = hash ? document.getElementById(hash) : null
        if (goal) goal.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth" })
        else {
          coursesLink.current?.focus({ preventScroll: true })
          if (document.activeElement !== coursesLink.current) setTimeout(() => coursesLink.current?.focus({ preventScroll: true }), 120)
        }
      }
    })
  }, [enter, leave])

  useEffect(() => { travel(placeOf(window.location.pathname)) }, [target, travel])

  // The bookshop room is fetched and decoded while the visitor looks at the island
  useEffect(() => {
    const load = () => { const im = new Image(); im.src = "/world/bookshop.webp"; void im.decode?.().catch(() => undefined) }
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number }
    if (w.requestIdleCallback) w.requestIdleCallback(load); else setTimeout(load, 1500)
  }, [])

  useEffect(() => {
    const onPop = () => { pushed.current = false }
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [])

  // Inside: the page under the bookshop sleeps (no scroll, no keyboard), Esc goes back out
  useEffect(() => {
    if (!open || !shop.current) return
    const root = document.documentElement
    const was = root.style.overflow
    root.style.overflow = "hidden"
    const wake = inertOthers(shop.current)
    return () => { root.style.overflow = was; wake() }
  }, [open])

  const toBookshop = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    if (placeOf(window.location.pathname) === "bookshop") return
    pushed.current = true
    travel("bookshop")
    window.history.pushState(null, "", "/courses")
  }

  const toIsland = useCallback((hash = "") => {
    travel("island")
    if (!hash && pushed.current) { pushed.current = false; window.history.back(); return }
    pushed.current = false
    window.history.pushState(null, "", `/${hash}`)
  }, [travel])

  useEffect(() => {
    if (target !== "bookshop") return
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") toIsland() }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [target, toIsland])

  // A slight change of perspective with the pointer (desktop only, never with reduced motion)
  useEffect(() => {
    const el = stage.current
    if (!el || reducedMotion() || !window.matchMedia("(pointer: fine)").matches) return
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0
    const tick = () => {
      x += (tx - x) * 0.06
      y += (ty - y) * 0.06
      el.style.setProperty("--px", x.toFixed(4))
      el.style.setProperty("--py", y.toFixed(4))
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.001 ? requestAnimationFrame(tick) : 0
    }
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      tx = ((e.clientX - r.left) / r.width) * 2 - 1
      ty = ((e.clientY - r.top) / r.height) * 2 - 1
      if (!raf) raf = requestAnimationFrame(tick)
    }
    const onLeave = () => { tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(tick) }
    el.addEventListener("pointermove", onMove)
    el.addEventListener("pointerleave", onLeave)
    return () => { el.removeEventListener("pointermove", onMove); el.removeEventListener("pointerleave", onLeave); cancelAnimationFrame(raf) }
  }, [])

  const menuLinks: WorldLink[] = [
    { href: "/courses", label: "Курсы — книжная лавка", onClick: toBookshop },
    { href: "#try", label: "Попробовать урок" },
    { href: "#teacher", label: "Преподаватель" },
    { href: "#prices", label: "Стоимость" },
    { href: "#faq", label: "Вопросы" },
    { href: "#contact", label: "Бесплатное пробное занятие" },
  ]

  const soundButton = (extra = "") => (
    <button
      type="button"
      className={`jw-iconbtn ${extra}`}
      onClick={sound.toggle}
      aria-pressed={sound.on}
      aria-label={sound.on ? "Выключить звук моря" : "Включить звук моря"}
      title={sound.on ? "Выключить звук моря" : "Звук моря"}
    >
      {sound.on ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
    </button>
  )

  return (
    <div className="jw">
      <section ref={stage} className="jw-stage" aria-labelledby="jw-title">
        <div ref={camera} className="jw-camera">
          <div className="jw-backdrop" aria-hidden="true">
            <div className="jw-sea" />
          </div>

          <div className="jw-scene">
            <div className="jw-glass">
              <header className="jw-head">
                <Link href="/" className="jw-logo" aria-label="LexIvrit · Студия иврита — на главную">
                  <LogoMark />
                  <b>LexIvrit</b>
                </Link>
                <nav className="jw-nav" aria-label="Основные разделы">
                  <a href="/courses" onClick={toBookshop}>Курсы</a>
                  <a href="#teacher">Преподаватель</a>
                  <a href="#prices" className="jw-wide">Стоимость</a>
                  <Link href="/login">Кабинет</Link>
                  {soundButton()}
                  <Link href="/login" className="jw-iconbtn jw-phone-only" aria-label="Личный кабинет">
                    <SquareUserRound aria-hidden="true" />
                  </Link>
                  <WorldMenu links={menuLinks} />
                </nav>
              </header>

              <h1 id="jw-title" className="jw-title">
                <span>Иврит для жизни</span> <span>в&nbsp;Израиле</span>
              </h1>

              <ul className="jw-list">
                <li>
                  <a ref={coursesLink} className="jw-row" href="/courses" onClick={toBookshop}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- a miniature from the approved picture */}
                    <img src="/world/thumb-course.webp" alt="" width={96} height={64} />
                    <span>Выбрать курс</span>
                    <ChevronRight aria-hidden="true" />
                  </a>
                </li>
                <li>
                  <a className="jw-row" href="#try">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a miniature from the approved picture */}
                    <img src="/world/thumb-lesson.webp" alt="" width={96} height={64} />
                    <span>Попробовать урок</span>
                    <ChevronRight aria-hidden="true" />
                  </a>
                </li>
                <li>
                  <a className="jw-row" href="#teacher">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a miniature from the approved picture */}
                    <img src="/world/thumb-lisel.webp" alt="" width={96} height={64} />
                    <span>Познакомиться с&nbsp;Лисэль</span>
                    <ChevronRight aria-hidden="true" />
                  </a>
                </li>
              </ul>
            </div>

            <div className="jw-isle">
              <span className="jw-shadow" aria-hidden="true" />
              {/* eslint-disable-next-line @next/next/no-img-element -- the island: one layer of the composed scene */}
              <img className="jw-layer" src="/world/island.webp" alt="" width={1672} height={941} fetchPriority="high" decoding="async" draggable={false} />
              <span className="jw-layer jw-crown" aria-hidden="true" />
              <span className="jw-layer jw-water" aria-hidden="true" />
              {GLOWS.map((g) => (
                <span key={`${g.x}-${g.y}`} className="jw-glow" aria-hidden="true" style={{ "--x": g.x, "--y": g.y, "--r": g.r, "--t": g.t } as CSSProperties} />
              ))}
              <span ref={door} className="jw-door" aria-hidden="true" />
              <WorldFox />
              <a className="jw-cta" href="#contact" data-paw>
                Бесплатное пробное занятие
              </a>
            </div>
          </div>
        </div>
      </section>

      {open && (
        <div ref={shop} className="jw-shop" role="region" aria-labelledby="jw-shop-title" data-arriving={shown === "island" ? "" : undefined}>
          <div className="jw-shop-scene">
            {/* eslint-disable-next-line @next/next/no-img-element -- the bookshop room, a picture under the real glass panel */}
            <img ref={shopImg} className="jw-shop-img" src="/world/bookshop.webp" alt="" width={1672} height={940} decoding="async" draggable={false} />
            <span className="jw-shop-glow" aria-hidden="true" />

            <div ref={panel} className="jw-shop-panel-wrap">
              <div className="jw-shop-panel">
                <h2 id="jw-shop-title" className="jw-shop-title" tabIndex={-1}>Курсы иврита</h2>
                <p className="jw-shop-lead">Выберите направление. Уровень и цели уточним на бесплатном пробном занятии.</p>
                <ul className="jw-courses">
                  {courses.map((c) => (
                    <li key={c.title}>
                      <details className="jw-course" name="jw-course">
                        <summary>
                          <span className="jw-course-name">{c.title}</span>
                          <span className="jw-course-level">{c.level}</span>
                          <ChevronRight aria-hidden="true" />
                        </summary>
                        <div className="jw-course-body">
                          <p>{c.description}</p>
                          <ul>
                            {c.features.map((f) => <li key={f}>{f}</li>)}
                          </ul>
                          <Link
                            className="jw-btn"
                            href="/#contact"
                            aria-label={`Записаться на пробное занятие: ${c.title}`}
                            onClick={(e) => { e.preventDefault(); toIsland("#contact") }}
                          >
                            Записаться на пробное <ArrowRight aria-hidden="true" />
                          </Link>
                        </div>
                      </details>
                    </li>
                  ))}
                </ul>
                <div className="jw-shop-foot">
                  <span>Не знаете, что выбрать?</span>
                  <Link className="jw-btn" href="/#contact" onClick={(e) => { e.preventDefault(); toIsland("#contact") }}>
                    Бесплатное пробное занятие
                  </Link>
                </div>
              </div>
            </div>

            <Link className="jw-back" href="/" onClick={(e) => { e.preventDefault(); toIsland() }}>
              <ArrowLeft aria-hidden="true" /> На остров
            </Link>
          </div>
          <div className="jw-shop-sound">{soundButton()}</div>
        </div>
      )}
    </div>
  )
}
