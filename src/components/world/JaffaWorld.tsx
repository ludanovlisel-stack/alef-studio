"use client"

import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react"
import { usePathname, useRouter } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, ArrowRight, CalendarDays, ChevronRight, CircleHelp, GraduationCap, Laptop, UserRound, Volume2, VolumeX, Wallet, type LucideIcon } from "lucide-react"
import { LogoMark } from "@/components/brand/Logo"
import { WorldFox } from "./WorldFox"
import { useSeaSound } from "./useSeaSound"
import { CafeLesson } from "./CafeLesson"
import { Reception, type InquiryOutcome, type WorldPrice } from "./Reception"
import "./world.css"

export type { WorldPrice }
export type WorldCourse = { title: string; level: string; description: string; features: string[] }

type Room = "bookshop" | "cafe" | "reception"
type Place = "island" | Room

/** The rooms of the island: their address, the spot the camera flies into (picture pixels), their picture */
const ROOMS: Record<Room, { path: string; spot: readonly [number, number]; zoom: number; img: string; nav: string; indoors: boolean }> = {
  bookshop: { path: "/courses", spot: [1090, 400], zoom: 3.6, img: "/world/bookshop.webp", nav: "courses", indoors: true },
  cafe: { path: "/try", spot: [862, 492], zoom: 3.4, img: "/world/cafe.webp", nav: "how", indoors: false },
  reception: { path: "/prices", spot: [1010, 610], zoom: 3, img: "/world/reception.webp", nav: "prices", indoors: true },
}
const placeOf = (path: string | null): Place =>
  (Object.keys(ROOMS) as Room[]).find((r) => ROOMS[r].path === path) ?? "island"
const roomOfNav = (key: string) => (Object.keys(ROOMS) as Room[]).find((r) => ROOMS[r].nav === key)

/**
 * The navigation of the site, in its usual order. Each item has its spot on the island (picture pixels):
 * the camera flies there first. «Курсы» goes on through the green door into the bookshop, «Как проходят занятия»
 * to the café table (a sample lesson); the other places have no room of their own yet, so the camera lands on
 * their part of the page; «Личный кабинет» opens the cabinet.
 */
type NavItem = { key: string; label: string; href: string; Icon: LucideIcon; spot: readonly [number, number] }
const NAV: readonly NavItem[] = [
  { key: "courses", label: "Курсы", href: "/courses", Icon: GraduationCap, spot: [1090, 400] },
  { key: "platform", label: "Платформа", href: "#platform", Icon: Laptop, spot: [770, 420] },
  { key: "how", label: "Как проходят занятия", href: "/try", Icon: CalendarDays, spot: [862, 492] },
  { key: "teacher", label: "Преподаватель", href: "#teacher", Icon: UserRound, spot: [1290, 470] },
  { key: "prices", label: "Стоимость", href: "/prices", Icon: Wallet, spot: [1010, 610] },
  { key: "faq", label: "Вопросы", href: "#faq", Icon: CircleHelp, spot: [640, 430] },
]
const CABINET: NavItem = { key: "cabinet", label: "Личный кабинет", href: "/login", Icon: UserRound, spot: [960, 230] }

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
 * The LexIvrit world: the island at blue hour with its glass pane, the bookshop and the café.
 * «Курсы» takes the camera through the green door into the bookshop (address /courses), «Как проходят занятия»
 * to the café table by the sea (/try), «Стоимость» and the trial-lesson button into the reception (/prices);
 * «На остров», Esc or the browser's Back bring it out again.
 * Direct links work both ways.
 * The picture layers are decoration only; every word, link and button is a real element.
 */
export function JaffaWorld({ courses, prices, inquiry }: {
  courses: ReadonlyArray<WorldCourse>
  prices: ReadonlyArray<WorldPrice>
  inquiry: InquiryOutcome
}) {
  const pathname = usePathname()
  const target = placeOf(pathname)
  // what is on screen once the camera has arrived
  const [shown, setShown] = useState<Place>(target)
  const shownRef = useRef<Place>(target)
  // set at the click, before the address catches up, so the camera starts at once
  const [going, setGoing] = useState<Place | null>(null)
  // the room on screen (or on its way): one at a time
  const room: Room | null = going !== null && going !== "island" ? going : target !== "island" ? target : shown !== "island" ? shown : null
  const open = room !== null
  const lastRoom = useRef<Room>("bookshop")

  const stage = useRef<HTMLElement>(null)
  const camera = useRef<HTMLDivElement>(null)
  const isle = useRef<HTMLDivElement>(null)
  const veil = useRef<HTMLDivElement>(null)
  const busy = useRef(false)
  const router = useRouter()
  const shop = useRef<HTMLDivElement>(null)
  const shopImg = useRef<HTMLImageElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const navLinks = useRef<Record<string, HTMLAnchorElement | null>>({})
  const zoom = useRef<{ origin: string; to: string } | null>(null)
  const pushed = useRef(false)
  const chain = useRef<Promise<void>>(Promise.resolve())

  const sound = useSeaSound(room !== null && ROOMS[room].indoors)

  /* ---- the camera ---- */

  const fades = () => Array.from(stage.current?.querySelectorAll<HTMLElement>(".jw-glass, .jw-cta") ?? [])

  const measure = useCallback((spot: readonly [number, number], scale: number) => {
    const cam = camera.current, il = isle.current
    if (!cam || !il) return null
    cam.getAnimations().forEach((a) => a.cancel())
    const r = il.getBoundingClientRect(), c = cam.getBoundingClientRect()
    const cx = r.left + (spot[0] / 1672) * r.width, cy = r.top + (spot[1] / 941) * r.height
    const dx = window.innerWidth / 2 - cx, dy = window.innerHeight / 2 - cy
    return { origin: `${cx - c.left}px ${cy - c.top}px`, to: `translate(${dx}px, ${dy}px) scale(${scale})` }
  }, [])

  // The other places: the camera flies to their spot, the screen dims like a passage, and the place opens
  const visit = useCallback(async (item: NavItem) => {
    if (busy.current) return
    busy.current = true
    const cam = camera.current, v = veil.current
    const motion = !reducedMotion()
    if (window.scrollY > 0 && motion) window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior })
    const steps: Animation[] = []
    const z = motion ? measure(item.spot, 2.7) : null
    if (cam && z) {
      cam.style.transformOrigin = z.origin
      steps.push(cam.animate([{ transform: "none" }, { transform: z.to }], { duration: 1150, easing: "cubic-bezier(.55,0,.3,1)", fill: "forwards" }))
      steps.push(...fades().map((el) => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, fill: "forwards" })))
    }
    if (v) steps.push(v.animate([{ opacity: 0 }, { opacity: 1 }], { delay: motion ? 700 : 0, duration: motion ? 450 : 200, easing: "ease-in", fill: "forwards" }))
    await Promise.all(steps.map((a) => a.finished.catch(() => undefined)))
    if (item.href.startsWith("/")) {
      router.push(item.href)
      busy.current = false
      return
    }
    window.history.pushState(null, "", `/${item.href}`)
    const goal = document.getElementById(item.href.slice(1))
    goal?.scrollIntoView({ behavior: "instant" as ScrollBehavior })
    cam?.getAnimations().forEach((a) => a.cancel())
    fades().forEach((el) => el.getAnimations().forEach((a) => a.cancel()))
    if (goal) {
      if (!goal.hasAttribute("tabindex")) goal.setAttribute("tabindex", "-1")
      goal.focus({ preventScroll: true })
    }
    if (v) {
      v.getAnimations().forEach((a) => a.cancel())
      await v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: motion ? 650 : 200, easing: "ease-out" }).finished.catch(() => undefined)
    }
    busy.current = false
  }, [measure, router])

  const go = (item: NavItem) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    void visit(item)
  }

  // The camera starts at once; the room is mounted meanwhile and fades in when its spot fills the screen
  const enter = useCallback(async (to: Room) => {
    const cam = camera.current
    if (!cam) return
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior })
    const motion = !reducedMotion()
    const t0 = performance.now()
    const steps: Animation[] = []
    if (motion) {
      const z = (zoom.current = measure(ROOMS[to].spot, ROOMS[to].zoom))
      if (z) {
        cam.style.transformOrigin = z.origin
        steps.push(cam.animate([{ transform: "none" }, { transform: z.to }], { duration: 1500, easing: "cubic-bezier(.55,0,.25,1)", fill: "forwards" }))
        steps.push(...fades().map((el) => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, fill: "forwards" })))
      }
    }
    setGoing(to)
    for (let i = 0; i < 60 && shop.current?.dataset.room !== to; i++) await nextFrame()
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

  const leave = useCallback(async (from: Room) => {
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
    // came straight to the room's address: the camera starts at its spot
    const z = zoom.current ?? measure(ROOMS[from].spot, ROOMS[from].zoom)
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
    zoom.current = null
    done()
  }, [measure])

  // The camera makes one trip at a time; the address (links, Back, Forward) says where to
  const travel = useCallback((want: Place) => {
    chain.current = chain.current.then(async () => {
      const from = shownRef.current
      if (want === from) return
      if (from !== "island") {
        await leave(from)
        shownRef.current = "island"
        setShown("island")
        setGoing(null)
        lastRoom.current = from
      }
      if (want !== "island") {
        await enter(want)
        shownRef.current = want
        setShown(want)
        setGoing(null)
        panel.current?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true })
        return
      }
      // after the page under the room wakes up
      await nextFrame(); await nextFrame()
      const hash = window.location.hash.slice(1)
      const goal = hash ? document.getElementById(hash) : null
      if (goal) goal.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth" })
      else {
        const link = () => navLinks.current[ROOMS[lastRoom.current].nav]
        link()?.focus({ preventScroll: true })
        if (document.activeElement !== link()) setTimeout(() => link()?.focus({ preventScroll: true }), 120)
      }
    })
  }, [enter, leave])

  useEffect(() => { travel(placeOf(window.location.pathname)) }, [target, travel])

  // The bookshop room is fetched and decoded while the visitor looks at the island
  useEffect(() => {
    const load = () => Object.values(ROOMS).forEach((r) => { const im = new Image(); im.src = r.img; void im.decode?.().catch(() => undefined) })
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

  const toRoom = (e: MouseEvent<HTMLAnchorElement>, to: Room, hash = "") => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    if (placeOf(window.location.pathname) === to) return
    pushed.current = true
    travel(to)
    window.history.pushState(null, "", ROOMS[to].path + hash)
  }

  // «Записаться» in a room: on to the reception, at the trial-lesson form («На остров» there goes home, not back)
  const toTrial = useCallback(() => {
    pushed.current = false
    travel("reception")
    window.history.pushState(null, "", "/prices#trial")
  }, [travel])

  const toIsland = useCallback((hash = "") => {
    travel("island")
    if (!hash && pushed.current) { pushed.current = false; window.history.back(); return }
    pushed.current = false
    window.history.pushState(null, "", `/${hash}`)
  }, [travel])

  useEffect(() => {
    if (target === "island") return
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
                <div className="jw-tools">{soundButton()}</div>
              </header>

              <h1 id="jw-title" className="jw-title">
                <span>Иврит для жизни</span> <span>в&nbsp;Израиле</span>
              </h1>

              <nav className="jw-list" aria-label="Разделы студии">
                <ul>
                  {NAV.map((item) => {
                    const r = roomOfNav(item.key)
                    return (
                    <li key={item.key}>
                      <a
                        ref={(el) => { navLinks.current[item.key] = el }}
                        className="jw-row"
                        href={r ? ROOMS[r].path : `/${item.href}`}
                        onClick={(e) => (r ? toRoom(e, r) : go(item)(e))}
                      >
                        <item.Icon aria-hidden="true" className="jw-row-icon" strokeWidth={1.4} />
                        <span>{item.label}</span>
                        <ChevronRight aria-hidden="true" className="jw-row-go" />
                      </a>
                    </li>
                    )
                  })}
                </ul>
                <Link className="jw-row jw-row-cabinet" href={CABINET.href} onClick={go(CABINET)}>
                  <CABINET.Icon aria-hidden="true" className="jw-row-icon" strokeWidth={1.4} />
                  <span>{CABINET.label}</span>
                  <ChevronRight aria-hidden="true" className="jw-row-go" />
                </Link>
              </nav>
            </div>

            <div ref={isle} className="jw-isle">
              <span className="jw-shadow" aria-hidden="true" />
              {/* eslint-disable-next-line @next/next/no-img-element -- the island: one layer of the composed scene */}
              <img className="jw-layer" src="/world/island.webp" alt="" width={1672} height={941} fetchPriority="high" decoding="async" draggable={false} />
              <span className="jw-layer jw-crown" aria-hidden="true" />
              <span className="jw-layer jw-water" aria-hidden="true" />
              {GLOWS.map((g) => (
                <span key={`${g.x}-${g.y}`} className="jw-glow" aria-hidden="true" style={{ "--x": g.x, "--y": g.y, "--r": g.r, "--t": g.t } as CSSProperties} />
              ))}
              <WorldFox />
              <a className="jw-cta" href="/prices#trial" onClick={(e) => toRoom(e, "reception", "#trial")} data-paw>
                Бесплатное пробное занятие
              </a>
            </div>
          </div>
        </div>
      </section>

      <div ref={veil} className="jw-veil" aria-hidden="true" />

      {room && (
        <div
          ref={shop}
          className={`jw-shop jw-room-${room}`}
          data-room={room}
          role="region"
          aria-labelledby={`jw-${room === "bookshop" ? "shop" : room}-title`}
          data-arriving={shown === room ? undefined : ""}
        >
          <div className="jw-shop-scene">
            {/* eslint-disable-next-line @next/next/no-img-element -- the room, a picture under the real glass panel */}
            <img ref={shopImg} className="jw-shop-img" src={ROOMS[room].img} alt="" width={1672} height={940} decoding="async" draggable={false} />
            <span className="jw-shop-glow" aria-hidden="true" />
            {room === "cafe" && <span className="jw-cafe-sea" aria-hidden="true" />}

            <div ref={panel} className="jw-shop-panel-wrap">
              <div className="jw-shop-panel">
                {room === "bookshop" ? (
                  <>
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
                                href="/prices#trial"
                                aria-label={`Записаться на пробное занятие: ${c.title}`}
                                onClick={(e) => { e.preventDefault(); toTrial() }}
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
                      <Link className="jw-btn" href="/prices#trial" onClick={(e) => { e.preventDefault(); toTrial() }}>
                        Бесплатное пробное занятие
                      </Link>
                    </div>
                  </>
                ) : room === "cafe" ? (
                  <CafeLesson onTrial={toTrial} onHow={() => toIsland("#how")} />
                ) : (
                  <Reception prices={prices} inquiry={inquiry} />
                )}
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
