"use client"

import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react"
import { usePathname } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, ChevronRight, CircleHelp, Coffee, ConciergeBell, Laptop, Mail, Menu, UserRound, Volume2, VolumeX, Wallet, X, type LucideIcon } from "lucide-react"
import { useSeaSound } from "./useSeaSound"
import { CafeLesson } from "./CafeLesson"
import { Reception, type WorldPrice } from "./Reception"
import { useInquiryOutcome } from "@/components/home/useInquiryOutcome"
import { CabinetRoom, FaqRoom, HowRoom, PlatformRoom, TeacherRoom, TrialRoom, TranslationsRoom, type WorldContent } from "./Rooms"
import "./world.css"

export type { WorldPrice, WorldContent }
export type WorldCourse = { title: string; level: string; description: string; features: string[] }

type Room = "bookshop" | "library" | "lessons" | "teacher" | "reception" | "lounge" | "study" | "booking" | "cafe" | "translations"
type Place = "island" | Room

/**
 * The rooms of the world. All sizes are in % of the room picture (1672 × 941):
 *   spot, zoom — the island in the vitrine the camera flies to (pixels of the panorama, 1344 × 756) and how close
 *   panel      — the glass panel: its side, its distance from that side, top and width (on an empty wall of the picture)
 *   back       — where «На остров» stands (left edge), clear of the panel
 *   focus      — what stays in sight on a phone, where the picture is cropped
 *   glows      — its lamps and lanterns, softly alive (x, y, size)
 */
type RoomDef = {
  path: string; nav: string; img: string; indoors: boolean
  spot: readonly [number, number]; zoom: number
  panel: { side: "left" | "right"; at: number; top: number; w: number }
  back: number; focus: number
  glows: ReadonlyArray<readonly [number, number, number]>
}
const ROOMS: Record<Room, RoomDef> = {
  bookshop: { path: "/courses", nav: "courses", img: "/world/bookshop.webp", indoors: true, spot: [767, 305], zoom: 3.6,
    panel: { side: "left", at: 8.5, top: 9, w: 34 }, back: 46, focus: 62, glows: [[62, 10, 9], [81, 49, 6], [54, 20, 4]] },
  library: { path: "/platform", nav: "platform", img: "/world/library.webp", indoors: true, spot: [440, 450], zoom: 3,
    panel: { side: "left", at: 5.5, top: 8, w: 36 }, back: 45, focus: 66, glows: [[65, 44, 6], [10, 11, 5], [38, 22, 4]] },
  lessons: { path: "/how", nav: "how", img: "/world/lessons.webp", indoors: true, spot: [708, 225], zoom: 4,
    panel: { side: "left", at: 9, top: 8, w: 34 }, back: 46, focus: 60, glows: [[58.5, 7, 7], [5.6, 44, 6], [48, 67, 4], [89, 20, 4]] },
  teacher: { path: "/about", nav: "teacher", img: "/world/teacher.webp", indoors: true, spot: [928, 268], zoom: 4,
    panel: { side: "left", at: 30, top: 7, w: 38 }, back: 6, focus: 50, glows: [[18, 45, 7], [55, 21, 4]] },
  reception: { path: "/prices", nav: "prices", img: "/world/reception.webp", indoors: true, spot: [750, 385], zoom: 3.8,
    panel: { side: "left", at: 5, top: 8, w: 38 }, back: 46, focus: 70, glows: [[15.5, 26, 6], [73, 43, 6]] },
  lounge: { path: "/faq", nav: "faq", img: "/world/lounge.webp", indoors: true, spot: [796, 495], zoom: 5,
    panel: { side: "left", at: 5, top: 8, w: 36 }, back: 45, focus: 70, glows: [[6, 25, 5], [76, 50, 6]] },
  study: { path: "/cabinet", nav: "cabinet", img: "/world/study.webp", indoors: true, spot: [537, 470], zoom: 4.6,
    panel: { side: "left", at: 13, top: 12, w: 36 }, back: 53, focus: 80, glows: [[69, 10, 6], [85, 48, 6], [18, 82, 4]] },
  booking: { path: "/trial", nav: "trial", img: "/world/booking.webp", indoors: true, spot: [467, 255], zoom: 3.4,
    panel: { side: "left", at: 9, top: 7, w: 35 }, back: 48, focus: 72, glows: [[41, 8, 7], [92, 50, 6], [51, 26, 3.5], [67.5, 25, 3.5]] },
  // Translations: the same study of the teacher (her own work), reached from her room and the site's links, not the menu
  translations: { path: "/translations", nav: "teacher", img: "/world/teacher.webp", indoors: true, spot: [928, 268], zoom: 4,
    panel: { side: "left", at: 30, top: 7, w: 38 }, back: 6, focus: 50, glows: [[18, 45, 7], [55, 21, 4]] },
  cafe: { path: "/try", nav: "try", img: "/world/cafe.webp", indoors: false, spot: [930, 455], zoom: 3.4,
    panel: { side: "right", at: 4, top: 6, w: 37 }, back: 4, focus: 30, glows: [[22, 16, 6], [13, 71, 7], [87, 44, 3]] },
}
/** The panorama: the approved picture, its words and buttons laid over it as real elements */
const PIC_W = 1344, PIC_H = 756
/** On a phone: the approved vertical vitrine (864 × 1152), shown from x = 34 to 830 as wide as the screen */
const PH_W = 864, PH_H = 1152
const DESKTOP = "(min-width: 1100px) and (min-height: 560px) and (min-aspect-ratio: 1/1)"
const onPhone = () => typeof window !== "undefined" && !window.matchMedia(DESKTOP).matches
/** Where the camera flies on the phone's vitrine (its pixels) and how close */
const PHONE_SPOT: Record<Room, readonly [number, number, number]> = {
  booking: [228, 600, 4.4], lessons: [452, 560, 5], teacher: [505, 625, 5.2], bookshop: [505, 650, 4.6],
  library: [250, 760, 4], reception: [402, 690, 5.6], study: [293, 795, 5.8], cafe: [668, 790, 4.4], lounge: [527, 812, 6],
  translations: [505, 625, 5.2],
}
/** (phone) the place of an element on the vertical vitrine, in its pixels */
const pat = (x: number, y: number, w: number, h: number) => ({ "--x": x, "--y": y, "--w": w, "--h": h }) as CSSProperties
/** Every picture comes in two sizes: 1672 px wide, and twice that (name@2x.webp) for screens with fine pixels */
const ROOM_SIZES = "max(100vw, 177.7svh)"
const roomSrcSet = (img: string) => `${img} 1672w, ${img.replace(".webp", "@2x.webp")} 3344w`
/** The same paintings as AVIF: half the weight, the same look (approved 12.12.2026, docs/world-avif). The WebP stay
 *  for browsers without AVIF (iOS before 16.4) */
const roomAvifSet = (img: string) => roomSrcSet(img).replaceAll(".webp", ".avif")
/** Whether this browser shows AVIF: asked once, with a 1×1 picture */
let avifOk: Promise<boolean> | null = null
const canAvif = () =>
  (avifOk ??= new Promise<boolean>((done) => {
    const im = new Image()
    im.onload = () => done(im.width > 0)
    im.onerror = () => done(false)
    im.src = "data:image/avif;base64,AAAAHGZ0eXBhdmlmAAAAAG1pZjFhdmlmbWlhZgAAANZtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAACJpbG9jAAAAAERAAAEAAQAAAAAA+gABAAAAAAAAAB0AAAAjaWluZgAAAAAAAQAAABVpbmZlAgAAAAABAABhdjAxAAAAAA5waXRtAAAAAAABAAAAVmlwcnAAAAA4aXBjbwAAAAxhdjFDgSACAAAAABRpc3BlAAAAAAAAAAEAAAABAAAAEHBpeGkAAAAAAwgICAAAABZpcG1hAAAAAAAAAAEAAQOBAgMAAAAlbWRhdBIACgc4AAaQENBpMhAZQmMEwAA0AACQQM6Xt10S"
  }))
/** A room's picture is fetched and decoded ahead (once), so it is ready when the camera gets there */
const fetched = new Set<Room>()
const prefetch = (r: Room) => {
  if (fetched.has(r)) return
  fetched.add(r)
  void canAvif().then((avif) => {
    const im = new Image()
    // the same choice as the room's picture: the same format, the sharp one for fine screens
    im.sizes = ROOM_SIZES
    im.srcset = avif ? roomAvifSet(ROOMS[r].img) : roomSrcSet(ROOMS[r].img)
    im.src = avif ? ROOMS[r].img.replace(".webp", ".avif") : ROOMS[r].img
    void im.decode?.().catch(() => undefined)
  })
}

const placeOf = (path: string | null): Place =>
  (Object.keys(ROOMS) as Room[]).find((r) => ROOMS[r].path === path) ?? "island"

/** The menu of the vitrine: each item is a room of the world (the blog joins it when there is one) */
const MENU: ReadonlyArray<{ key: string; label: string; room: Room; x: number }> = [
  { key: "courses", label: "Курсы", room: "bookshop", x: 312 },
  { key: "platform", label: "Платформа", room: "library", x: 405 },
  { key: "teacher", label: "О нас", room: "teacher", x: 494 },
  { key: "prices", label: "Стоимость", room: "reception", x: 582 },
]

/** The quick glass buttons on the stand (and «Контакты», the form at the end of the page) */
/** (on the vitrine: the glass buttons of its stand, centre and size, a little turned like the stand) */
const DOCK: ReadonlyArray<{ key: string; label: string; room: Room; Icon: LucideIcon; at: readonly [number, number, number, number] }> = [
  { key: "how", label: "Занятия", room: "lessons", Icon: CalendarDays, at: [473, 713, 98, 39] },
  { key: "teacher-dock", label: "Преподаватель", room: "teacher", Icon: UserRound, at: [614, 713, 152, 39] },
  { key: "faq", label: "Вопросы", room: "lounge", Icon: CircleHelp, at: [753, 713, 92, 39] },
]
const CONTACTS_AT = [868, 713, 104, 39] as const

/** «Уровни & Маршруты»: each opens its course in the library (the index of the course there) */
const LEVELS: ReadonlyArray<{ mark: string; he: boolean; name: string; hint: string; course: number; x: number; y: number; px: number; py: number }> = [
  { mark: "א", he: true, name: "С нуля", hint: "алфавит и чтение", course: 0, x: 1070, y: 194, px: 558, py: 240 },
  { mark: "ב", he: true, name: "Разговорный", hint: "быт и работа", course: 1, x: 1158, y: 194, px: 657, py: 240 },
  { mark: "ג", he: true, name: "YAEL", hint: "к экзамену", course: 2, x: 1070, y: 225, px: 558, py: 277 },
  { mark: "6+", he: false, name: "Дети 6+", hint: "игровые уроки", course: 3, x: 1158, y: 225, px: 657, py: 277 },
]
/** (phone) the glass buttons of the stand: centre, size, in the vitrine's pixels; the stand turns a little */
const PHONE_DOCK: ReadonlyArray<{ key: string; label: string; room: Room | null; at: readonly [number, number, number, number] }> = [
  { key: "how", label: "Занятия", room: "lessons", at: [290, 1004, 100, 48] },
  { key: "teacher-dock", label: "Преподаватель", room: "teacher", at: [430, 988, 152, 50] },
  { key: "faq", label: "Вопросы", room: "lounge", at: [568, 976, 94, 44] },
  { key: "contacts", label: "Контакты", room: null, at: [681, 959, 104, 48] },
]
/** (phone) the houses of the small painted map in «Островки студии» */
const PHONE_MAP: Partial<Record<Room, readonly [number, number]>> = {
  booking: [587, 427], lessons: [627, 401], bookshop: [673, 403], cafe: [713, 435], library: [646, 470],
}

/**
 * «Островки студии»: the names on the small map of the vitrine (its pixels). On a phone the map is a picture of its
 * own: that part of the panorama, 1056–1262 × 320–432.
 */
type MapPin = { room: Room; name: string; hint: string; x: number; y: number }
const MAP: readonly MapPin[] = [
  { room: "booking", name: "Приёмная", hint: "запись на бесплатное пробное занятие", x: 1098, y: 344 },
  { room: "lessons", name: "Школа", hint: "как проходят занятия", x: 1170, y: 324 },
  { room: "bookshop", name: "Библиотека", hint: "курсы и направления", x: 1226, y: 351 },
  { room: "library", name: "Платформа", hint: "уроки, карточки и личный кабинет", x: 1096, y: 404 },
  { room: "cafe", name: "Кафе", hint: "демо-урок за столиком у моря", x: 1212, y: 408 },
]

/**
 * The islands of the archipelago (picture pixels): the name over each (centre, top, length of the thin line down to
 * the island), and the island itself, which can be clicked too.
 */
type Isle = { room: Room; name: string; about: string; Icon: LucideIcon; x: number; y: number; line: number; box: readonly [number, number, number, number]; pbox?: readonly [number, number, number, number] }
const ISLES: readonly Isle[] = [
  { room: "booking", name: "Приёмная", about: "запись на бесплатное пробное занятие", Icon: ConciergeBell, x: 467, y: 160, line: 8, box: [342, 165, 592, 348], pbox: [110, 530, 330, 690] },
  { room: "lessons", name: "Школа", about: "как проходят занятия", Icon: CalendarDays, x: 700, y: 176, line: 8, box: [588, 182, 808, 273], pbox: [340, 515, 550, 600] },
  { room: "teacher", name: "Преподаватель", about: "о преподавателе", Icon: UserRound, x: 930, y: 222, line: 8, box: [842, 232, 1033, 323] },
  { room: "bookshop", name: "Библиотека", about: "курсы и направления", Icon: BookOpen, x: 767, y: 254, line: 8, box: [692, 265, 867, 357], pbox: [440, 595, 560, 700] },
  { room: "library", name: "Платформа", about: "учебная платформа", Icon: Laptop, x: 380, y: 368, line: 8, box: [308, 365, 600, 573], pbox: [150, 700, 350, 870] },
  { room: "reception", name: "Стоимость", about: "цены на занятия", Icon: Wallet, x: 640, y: 380, line: 8, box: [640, 360, 760, 412], pbox: [362, 660, 445, 725] },
  { room: "cafe", name: "Кафе", about: "демонстрационный урок", Icon: Coffee, x: 945, y: 386, line: 8, box: [817, 392, 1042, 540], pbox: [560, 715, 767, 855] },
  { room: "lounge", name: "Вопросы", about: "частые вопросы", Icon: CircleHelp, x: 796, y: 456, line: 8, box: [771, 461, 821, 528], pbox: [500, 775, 552, 845] },
]

/** The lighthouse and lit windows of the picture (x, y, radius in its pixels; flicker period) */
const GLOWS = [
  { x: 467, y: 180, r: 16, t: "4.1s" },
  { x: 767, y: 322, r: 24, t: "5.3s" },
  { x: 932, y: 462, r: 26, t: "3.7s" },
  { x: 425, y: 432, r: 26, t: "6.2s" },
] as const

/** A place on the vitrine picture: left, top, width, height in its pixels */
const at = (x: number, y: number, w: number, h: number) => ({ "--x": x, "--y": y, "--w": w, "--h": h }) as CSSProperties
const centred = ([cx, cy, w, h]: readonly [number, number, number, number]) => at(cx - w / 2, cy - h / 2, w, h)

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
 * The LexIvrit world: the island at blue hour with its glass pane, and a room for every part of the site:
 * the bookshop (courses), the library (the platform), the lesson room, the teacher's study, the reception (prices),
 * the lounge (questions), the personal study (the cabinet), the room for signing up and the café by the sea
 * (a sample lesson). Each item of the pane takes the camera into its room, each room has its own address;
 * «На остров», Esc or the browser's Back bring it out again.
 * Direct links work both ways.
 * The picture layers are decoration only; every word, link and button is a real element.
 */
export function JaffaWorld({ courses, prices, content }: {
  courses: ReadonlyArray<WorldCourse>
  prices: ReadonlyArray<WorldPrice>
  content: WorldContent
}) {
  // The trial form's outcome, from the address the form came back to
  const inquiry = useInquiryOutcome()
  const pathname = usePathname()
  const target = placeOf(pathname)
  // The brand line is the page heading only on the island; in a room the room's title is the heading (one per address for search)
  const Brand = target === "island" ? "h1" : "div"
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
  const view = useRef<HTMLDivElement>(null)
  const clip = useRef<string | null>(null)
  const wantCourse = useRef<number | null>(null)
  const [menu, setMenu] = useState(false)
  const [mapHint, setMapHint] = useState<MapPin | null>(null)
  const camera = useRef<HTMLDivElement>(null)
  const isle = useRef<HTMLDivElement>(null)
  const scene = useRef<HTMLDivElement>(null)
  const shop = useRef<HTMLDivElement>(null)
  const shopImg = useRef<HTMLImageElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const navLinks = useRef<Record<string, HTMLAnchorElement | null>>({})
  const zoom = useRef<{ origin: string; mid: string; to: string } | null>(null)
  const pushed = useRef(false)
  const chain = useRef<Promise<void>>(Promise.resolve())

  const sound = useSeaSound(room !== null && ROOMS[room].indoors)

  /* ---- the camera ---- */

  const fades = () => Array.from(stage.current?.querySelectorAll<HTMLElement>(".jw-fade") ?? [])

  const measure = useCallback((room: Room) => {
    const cam = camera.current, il = isle.current
    if (!cam || !il) return null
    cam.getAnimations().forEach((a) => a.cancel())
    // on a phone the vitrine is the vertical picture: its own spots
    const phone = onPhone()
    const [sx, sy, scale] = phone ? PHONE_SPOT[room] : [ROOMS[room].spot[0], ROOMS[room].spot[1], ROOMS[room].zoom]
    const r = il.getBoundingClientRect(), c = cam.getBoundingClientRect()
    const cx = r.left + (sx / (phone ? PH_W : PIC_W)) * r.width, cy = r.top + (sy / (phone ? PH_H : PIC_H)) * r.height
    const dx = window.innerWidth / 2 - cx, dy = window.innerHeight / 2 - cy
    // the island first fills the view (a small world of its own), then the camera goes on into it
    return {
      origin: `${cx - c.left}px ${cy - c.top}px`,
      mid: `translate(${dx}px, ${dy}px) scale(${(scale * 0.6).toFixed(3)})`,
      to: `translate(${dx}px, ${dy}px) scale(${scale})`,
    }
  }, [])

  // The camera starts at once; the room is mounted meanwhile and fades in when its spot fills the screen
  const enter = useCallback(async (to: Room) => {
    const cam = camera.current
    if (!cam) return
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior })
    const motion = !reducedMotion()
    const t0 = performance.now()
    const steps: Animation[] = []
    if (motion) {
      const z = (zoom.current = measure(to))
      if (z) {
        cam.style.transformOrigin = z.origin
        steps.push(cam.animate([
          { transform: "none", easing: "cubic-bezier(.5,0,.3,1)" },
          { transform: z.mid, offset: 0.55, easing: "cubic-bezier(.45,0,.6,1)" },
          { transform: z.to },
        ], { duration: 2100, fill: "forwards" }))
        steps.push(...fades().map((el) => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, fill: "forwards" })))
        const v = view.current
        const from = v ? getComputedStyle(v).clipPath : "none"
        if (v && from && from !== "none") {
          clip.current = from
          steps.push(v.animate([{ clipPath: from }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], { duration: 700, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" }))
        }
      }
    }
    setGoing(to)
    for (let i = 0; i < 60 && shop.current?.dataset.room !== to; i++) await nextFrame()
    const ov = shop.current, img = shopImg.current, pnl = panel.current
    if (!ov || !img || !pnl) return
    // from one room into another the same layers are reused: what the way out left on them goes
    for (const el of [ov, img, pnl]) el.getAnimations().forEach((an) => an.cancel())
    if (!motion) {
      await ov.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, fill: "both" }).finished
      return
    }
    const at = (ms: number) => Math.max(0, ms - (performance.now() - t0))
    steps.push(
      ov.animate([{ opacity: 0 }, { opacity: 1 }], { delay: at(1500), duration: 620, easing: "ease-in-out", fill: "both" }),
      img.animate([{ transform: "scale(1)" }, { transform: "scale(1.05)" }], { delay: at(1500), duration: 1300, easing: "cubic-bezier(.2,.6,.3,1)", fill: "backwards" }),
      pnl.animate([{ opacity: 0, transform: "translateY(24px) scale(.97)" }, { opacity: 1, transform: "none" }], { delay: at(1950), duration: 620, easing: "cubic-bezier(.2,.7,.2,1)", fill: "backwards" }),
    )
    await Promise.all(steps.map((a) => a.finished.catch(() => undefined)))
  }, [measure])

  const leave = useCallback(async (from: Room) => {
    const cam = camera.current, ov = shop.current, img = shopImg.current, pnl = panel.current
    const done = () => {
      cam?.getAnimations().forEach((a) => a.cancel())
      view.current?.getAnimations().forEach((a) => a.cancel())
      fades().forEach((el) => el.getAnimations().forEach((a) => a.cancel()))
    }
    if (!cam || !ov || !img || !pnl) return done()
    if (reducedMotion()) {
      await ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: "forwards" }).finished
      return done()
    }
    // came straight to the room's address: the camera starts at its spot
    const z = zoom.current ?? measure(from)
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
    if (view.current && clip.current) {
      steps.push(view.current.animate([{ clipPath: "inset(0px 0px 0px 0px round 0px)" }, { clipPath: clip.current }], { delay: 950, duration: 650, easing, fill: "both" }))
    }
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
        // a level of «Уровни & Маршруты» opens its course in the library
        if (want === "bookshop" && wantCourse.current !== null) {
          const d = panel.current?.querySelectorAll<HTMLDetailsElement>(".jw-course")[wantCourse.current]
          if (d) d.open = true
        }
        wantCourse.current = null
        panel.current?.querySelector<HTMLElement>(".jw-shop-title")?.focus({ preventScroll: true })
        return
      }
      // after the page under the room wakes up
      await nextFrame(); await nextFrame()
      const hash = window.location.hash.slice(1)
      const goal = hash ? document.getElementById(hash) : null
      if (goal) goal.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth" })
      else {
        // back to the item that opened the room (the trial button for the sign-up room and the café)
        const k = ROOMS[lastRoom.current].nav
        const link = () => [navLinks.current["v:" + k], navLinks.current["p:" + k], navLinks.current[k]].find((el) => el && el.offsetParent !== null)
          ?? stage.current?.querySelector<HTMLElement>(".jw-o-cta, .jw-p-cta, .jw-cta")
        link()?.focus({ preventScroll: true })
        if (document.activeElement !== link()) setTimeout(() => link()?.focus({ preventScroll: true }), 120)
      }
    })
  }, [enter, leave])

  useEffect(() => {
    // the old address of the trial-lesson form (/prices#trial) opens the room for signing up
    if (window.location.pathname === "/prices" && window.location.hash === "#trial") {
      window.history.replaceState(null, "", "/trial")
      return
    }
    travel(placeOf(window.location.pathname))
  }, [target, travel])

  // On a phone the words must stay on their painted places whatever the phone does to text (Android's font size
  // setting enlarges all text, in any browser): if one spills out of its place, all of them get smaller together
  useEffect(() => {
    const st = stage.current
    if (!st) return
    let raf = 0
    const fit = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const ov = st.querySelector<HTMLElement>(".jw-pover")
        if (!ov || getComputedStyle(ov).display === "none") return
        let tz = 1
        for (let i = 0; i < 4; i++) {
          ov.style.setProperty("--tz", tz.toFixed(3))
          // the words themselves (not the larger invisible finger targets around small buttons) against their place
          let r = 1
          const range = document.createRange()
          ov.querySelectorAll<HTMLElement>("[data-fit]").forEach((el) => {
            const box = el.getBoundingClientRect()
            range.selectNodeContents(el)
            const t = range.getBoundingClientRect()
            // the width of every one; the height of the lines that wrap (glyph boxes of a display font are taller than its lines)
            if (box.width) r = Math.max(r, (t.width - 1) / box.width, el.dataset.fit === "lines" ? (t.height - 1) / box.height : 1)
          })
          if (r <= 1.005) break
          tz = Math.min(2, tz * r)
        }
      })
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(st)
    void document.fonts?.ready.then(fit)
    return () => { ro.disconnect(); cancelAnimationFrame(raf) }
  }, [])

  // The two most visited rooms are fetched while the visitor looks at the island; the others when pointed at.
  // Only on a computer with a good connection: on a phone they were 1.7 MB nobody had asked for yet.
  useEffect(() => {
    const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
    if (!window.matchMedia(DESKTOP).matches || net?.saveData || /(^|-)(2g|3g)$/.test(net?.effectiveType ?? "")) return
    const load = () => { prefetch("bookshop"); prefetch("booking") }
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

  const toRoom = (e: MouseEvent<HTMLAnchorElement>, to: Room) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    setMenu(false)
    if (placeOf(window.location.pathname) === to) return
    pushed.current = true
    travel(to)
    window.history.pushState(null, "", ROOMS[to].path)
  }

  // From one room on to another («На остров» there goes home, not back)
  const moveTo = useCallback((to: Room) => {
    pushed.current = false
    travel(to)
    window.history.pushState(null, "", ROOMS[to].path)
  }, [travel])
  const toTrial = useCallback(() => moveTo("booking"), [moveTo])
  const toCafe = useCallback(() => moveTo("cafe"), [moveTo])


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

  // The menu of a phone closes with Esc
  useEffect(() => {
    if (!menu) return
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false) }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [menu])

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
        <header className="jw-head jw-fade">
          <Link href="/" className="jw-logo" aria-label="LexIvrit · Студия иврита — на главную">
            <span className="jw-logo-mark" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element -- Little Ember, the studio's fox */}
              <img src="/world/fox-mark.webp" alt="" width={44} height={44} />
              <i lang="he">א</i>
            </span>
            <span className="jw-logo-text">
              <b>LexIvrit</b>
              <small>студия иврита</small>
            </span>
          </Link>
          <button
            type="button"
            className="jw-burger"
            aria-expanded={menu}
            aria-controls="jw-menu"
            aria-label={menu ? "Закрыть меню" : "Открыть меню"}
            onClick={() => setMenu((m) => !m)}
          >
            {menu ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
          <nav id="jw-menu" className="jw-menu" data-open={menu ? "" : undefined} aria-label="Разделы студии">
            <ul>
              {MENU.map((m) => (
                <li key={m.key}>
                  <a
                    ref={(el) => { navLinks.current[m.key] = el }}
                    href={ROOMS[m.room].path}
                    onClick={(e) => toRoom(e, m.room)}
                    onPointerEnter={() => prefetch(m.room)}
                    onFocus={() => prefetch(m.room)}
                  >
                    {m.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="jw-tools">
            {soundButton()}
            <a
              ref={(el) => { navLinks.current.cabinet = el }}
              className="jw-cabinet"
              href={ROOMS.study.path}
              onClick={(e) => toRoom(e, "study")}
              onPointerEnter={() => prefetch("study")}
              onFocus={() => prefetch("study")}
            >
              <UserRound aria-hidden="true" strokeWidth={1.7} />
              <span>Личный кабинет</span>
            </a>
          </div>
        </header>

        <div className="jw-hero jw-fade">
          <Brand className="jw-h1 font-display">
            <span className="jw-brand">LexIvrit</span>
            <span className="jw-sub">Иврит для жизни в&nbsp;Израиле</span>
          </Brand>
          <p className="jw-lead">Индивидуальные занятия, живая речь и&nbsp;интерактивная платформа для взрослых и&nbsp;детей</p>
          <a
            ref={(el) => { navLinks.current.trial = el }}
            className="jw-cta"
            href={ROOMS.booking.path}
            onClick={(e) => toRoom(e, "booking")}
            onPointerEnter={() => prefetch("booking")}
            onFocus={() => prefetch("booking")}
          >
            Бесплатное пробное занятие <ArrowRight aria-hidden="true" />
          </a>
        </div>

        <aside className="jw-widgets jw-fade" aria-label="Коротко о студии">
          <section className="jw-wg" style={{ "--i": 0 } as CSSProperties} aria-labelledby="jw-wg-levels">
            <h2 id="jw-wg-levels" className="jw-wg-title">Уровни &amp; Маршруты</h2>
            <ul className="jw-levels">
              {LEVELS.map((l) => (
                <li key={l.name}>
                  <a
                    className="jw-lv"
                    href={ROOMS.bookshop.path}
                    aria-label={`${l.name}: ${l.hint}`}
                    onClick={(e) => { wantCourse.current = l.course; toRoom(e, "bookshop") }}
                    onPointerEnter={() => prefetch("bookshop")}
                    onFocus={() => prefetch("bookshop")}
                  >
                    <span className="jw-lv-mark" lang={l.he ? "he" : undefined}>{l.mark}</span>
                    <span className="jw-lv-name">{l.name}</span>
                    <span className="jw-lv-hint">{l.hint}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>

          <section className="jw-wg" style={{ "--i": 1 } as CSSProperties} aria-labelledby="jw-wg-map">
            <h2 id="jw-wg-map" className="jw-wg-title">Островки студии</h2>
            <div className="jw-map">
              {/* eslint-disable-next-line @next/next/no-img-element -- the small map: the names on it are real links */}
              <img src="/world/panorama-map.webp" alt="" width={412} height={224} loading="lazy" decoding="async" draggable={false} />
              <ul>
                {MAP.map((m) => (
                  <li key={m.room}>
                    <a
                      className="jw-pin"
                      href={ROOMS[m.room].path}
                      aria-label={`${m.name}: ${m.hint}`}
                      style={{ "--mx": `${((m.x - 1056) / 206) * 100}%`, "--my": `${((m.y - 320) / 112) * 100}%` } as CSSProperties}
                      onClick={(e) => toRoom(e, m.room)}
                      onPointerEnter={() => { prefetch(m.room); setMapHint(m) }}
                      onPointerLeave={() => setMapHint(null)}
                      onFocus={() => { prefetch(m.room); setMapHint(m) }}
                      onBlur={() => setMapHint(null)}
                    >
                      {m.name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <p className="jw-map-hint" aria-hidden="true">
              {mapHint ? <><b>{mapHint.name}</b> — {mapHint.hint}</> : "Нажмите на островок, чтобы зайти"}
            </p>
          </section>

          <section className="jw-wg jw-wg-pf" style={{ "--i": 2 } as CSSProperties} aria-labelledby="jw-wg-pf">
            <h2 id="jw-wg-pf" className="jw-wg-title">Интерактивная платформа</h2>
            <div className="jw-window" aria-hidden="true">
              <span className="jw-window-bar"><i /><i /><i /></span>
              {/* eslint-disable-next-line @next/next/no-img-element -- a glimpse of the platform */}
              <img src="/home/platform-flashcards.webp" alt="Карточки для повторения слов на платформе LexIvrit" width={320} height={200} loading="lazy" decoding="async" draggable={false} />
            </div>
            <p className="jw-wg-text">Уроки, карточки и упражнения с&nbsp;автопроверкой — в&nbsp;личном кабинете</p>
            <a
              ref={(el) => { navLinks.current.try = el }}
              className="jw-mini-cta"
              href={ROOMS.cafe.path}
              onClick={(e) => toRoom(e, "cafe")}
              onPointerEnter={() => prefetch("cafe")}
              onFocus={() => prefetch("cafe")}
            >
              Пробное задание <ArrowRight aria-hidden="true" />
            </a>
          </section>
        </aside>

        <nav className="jw-dock jw-fade" aria-label="Быстрые ссылки">
          {DOCK.map((d) => (
            <a
              key={d.key}
              ref={(el) => { navLinks.current[d.key] = el }}
              href={ROOMS[d.room].path}
              onClick={(e) => toRoom(e, d.room)}
              onPointerEnter={() => prefetch(d.room)}
              onFocus={() => prefetch(d.room)}
            >
              <d.Icon aria-hidden="true" strokeWidth={1.6} />
              {d.label}
            </a>
          ))}
          <a href="#contact" onClick={() => setMenu(false)}>
            <Mail aria-hidden="true" strokeWidth={1.6} />
            Контакты
          </a>
        </nav>

        {/* The vitrine (a large screen): the real words and buttons, each on its place of the picture */}
        <div className="jw-over jw-fade">
          <Link href="/" className="jw-at jw-o-logo" style={at(76, 62, 160, 42)} aria-label="LexIvrit · Студия иврита — на главную">
            {/* eslint-disable-next-line @next/next/no-img-element -- the fox and alef of the studio's sign */}
            <img src="/world/vitrine-logo.webp" alt="" width={48} height={50} />
            <span><small>Studio</small><b>LexIvrit</b></span>
          </Link>
          <nav className="jw-o-menu" aria-label="Разделы студии">
            {MENU.map((m) => (
              <a
                key={m.key}
                ref={(el) => { navLinks.current["v:" + m.key] = el }}
                className="jw-at jw-o-link"
                style={{ "--x": m.x, "--y": 84 } as CSSProperties}
                href={ROOMS[m.room].path}
                onClick={(e) => toRoom(e, m.room)}
                onPointerEnter={() => prefetch(m.room)}
                onFocus={() => prefetch(m.room)}
              >
                {m.label}
              </a>
            ))}
          </nav>
          <div className="jw-at jw-o-sound" style={{ "--x": 652, "--y": 84 } as CSSProperties}>{soundButton()}</div>
          <a
            ref={(el) => { navLinks.current["v:cabinet"] = el }}
            className="jw-at jw-o-gold jw-o-cabinet"
            style={at(1143, 69, 125, 30)}
            href={ROOMS.study.path}
            onClick={(e) => toRoom(e, "study")}
            onPointerEnter={() => prefetch("study")}
            onFocus={() => prefetch("study")}
          >
            Личный кабинет
          </a>

          <Brand id="jw-title" className="jw-at jw-o-h1 font-display" style={at(76, 140, 340, 112)}>
            <span className="jw-o-brand">LexIvrit</span>
            <span className="jw-o-sub">Иврит для жизни в&nbsp;Израиле</span>
          </Brand>
          <p className="jw-at jw-o-lead" style={at(77, 264, 300, 74)}>
            Индивидуальные занятия, живая речь и&nbsp;интерактивная платформа для взрослых и&nbsp;детей
          </p>
          <a
            ref={(el) => { navLinks.current["v:trial"] = el }}
            className="jw-at jw-o-gold jw-o-cta"
            style={at(76, 345, 240, 36)}
            href={ROOMS.booking.path}
            onClick={(e) => toRoom(e, "booking")}
            onPointerEnter={() => prefetch("booking")}
            onFocus={() => prefetch("booking")}
          >
            Бесплатное пробное занятие <ArrowRight aria-hidden="true" />
          </a>

          <section className="jw-at jw-o-wg" style={at(1048, 145, 220, 103)} aria-labelledby="jw-o-levels">
            <h2 id="jw-o-levels" className="jw-o-title">Уровни &amp; Маршруты</h2>
          </section>
          <ul className="jw-o-levels">
            {LEVELS.map((l) => (
              <li key={l.name}>
                <a
                  className="jw-at jw-o-lv"
                  style={at(l.x - 13, l.y - 15, 92, 30)}
                  href={ROOMS.bookshop.path}
                  aria-label={`${l.name}: ${l.hint}`}
                  onClick={(e) => { wantCourse.current = l.course; toRoom(e, "bookshop") }}
                  onPointerEnter={() => prefetch("bookshop")}
                  onFocus={() => prefetch("bookshop")}
                >
                  <b>{l.name}</b>
                  <small>{l.hint}</small>
                </a>
              </li>
            ))}
          </ul>

          <section className="jw-at jw-o-wg" style={at(1048, 270, 220, 165)} aria-labelledby="jw-o-isles">
            <h2 id="jw-o-isles" className="jw-o-title">Островки студии</h2>
            <p className="jw-o-hint" aria-hidden="true">{mapHint ? mapHint.hint : "нажмите на островок"}</p>
          </section>
          <ul className="jw-o-pins">
            {MAP.map((m) => (
              <li key={m.room}>
                <a
                  className="jw-at jw-o-pin"
                  style={{ "--x": m.x, "--y": m.y } as CSSProperties}
                  href={ROOMS[m.room].path}
                  aria-label={`${m.name}: ${m.hint}`}
                  onClick={(e) => toRoom(e, m.room)}
                  onPointerEnter={() => { prefetch(m.room); setMapHint(m) }}
                  onPointerLeave={() => setMapHint(null)}
                  onFocus={() => { prefetch(m.room); setMapHint(m) }}
                  onBlur={() => setMapHint(null)}
                >
                  {m.name}
                </a>
              </li>
            ))}
          </ul>

          <a
            ref={(el) => { navLinks.current["v:try"] = el }}
            className="jw-at jw-o-wg jw-o-pf"
            style={at(1070, 456, 198, 141)}
            href={ROOMS.cafe.path}
            onClick={(e) => toRoom(e, "cafe")}
            onPointerEnter={() => prefetch("cafe")}
            onFocus={() => prefetch("cafe")}
          >
            <span className="jw-o-title">Интерактивная платформа</span>
            <span className="jw-o-pf-go">Пробное задание <ArrowRight aria-hidden="true" /></span>
          </a>

          <nav className="jw-o-dock" aria-label="Быстрые ссылки">
            {DOCK.map((d) => (
              <a
                key={d.key}
                ref={(el) => { navLinks.current["v:" + d.key] = el }}
                className="jw-at jw-o-btn"
                style={centred(d.at)}
                href={ROOMS[d.room].path}
                onClick={(e) => toRoom(e, d.room)}
                onPointerEnter={() => prefetch(d.room)}
                onFocus={() => prefetch(d.room)}
              >
                {d.label}
              </a>
            ))}
            <a className="jw-at jw-o-btn" style={centred(CONTACTS_AT)} href="#contact">Контакты</a>
          </nav>
        </div>

        {/* The vitrine on a phone: the same real words and buttons, on their places of the vertical picture */}
        <div className="jw-pover jw-fade">
          <div className="jw-pat jw-p-bar" data-fit style={pat(84, 84, 400, 60)}>
            <Link href="/" className="jw-p-logo" aria-label="LexIvrit · Студия иврита — на главную">
              {/* eslint-disable-next-line @next/next/no-img-element -- the fox and alef of the studio's sign */}
              <img src="/world/vitrine-logo.webp" alt="" width={48} height={50} />
              <span><small>Studio</small><b>LexIvrit</b></span>
            </Link>
          </div>
          <div className="jw-pat jw-p-tools" style={pat(470, 88, 168, 54)}>
            {soundButton("jw-p-icon")}
            <button
              type="button"
              className="jw-p-icon"
              aria-expanded={menu}
              aria-controls="jw-pmenu"
              aria-label={menu ? "Закрыть меню" : "Открыть меню"}
              onClick={() => setMenu((m) => !m)}
            >
              {menu ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
            </button>
          </div>
          <a
            ref={(el) => { navLinks.current["p:cabinet"] = el }}
            className="jw-pat jw-p-gold jw-p-cabinet" data-fit
            style={pat(644, 96, 138, 40)}
            href={ROOMS.study.path}
            aria-label="Личный кабинет"
            onClick={(e) => toRoom(e, "study")}
            onFocus={() => prefetch("study")}
          >
            Кабинет
          </a>
          <nav id="jw-pmenu" className="jw-p-menu" data-open={menu ? "" : undefined} aria-label="Разделы студии">
            <ul>
              {MENU.map((m) => (
                <li key={m.key}>
                  <a
                    ref={(el) => { navLinks.current["p:" + m.key] = el }}
                    href={ROOMS[m.room].path}
                    onClick={(e) => toRoom(e, m.room)}
                    onFocus={() => prefetch(m.room)}
                  >
                    {m.label}
                  </a>
                </li>
              ))}
              <li><a href="#contact" onClick={() => setMenu(false)}>Контакты</a></li>
            </ul>
          </nav>

          <Brand data-fit className="jw-pat jw-p-h1 font-display" style={pat(92, 172, 432, 126)}>
            <span className="jw-p-brand">LexIvrit</span>
            <span className="jw-p-sub">Иврит для жизни в&nbsp;Израиле</span>
          </Brand>
          <p data-fit="lines" className="jw-pat jw-p-lead" style={pat(93, 304, 420, 100)}>
            Индивидуальные занятия, живая речь и&nbsp;интерактивная платформа для взрослых и&nbsp;детей
          </p>
          <a
            ref={(el) => { navLinks.current["p:trial"] = el }}
            className="jw-pat jw-p-gold jw-p-cta" data-fit
            style={pat(92, 412, 352, 62)}
            href={ROOMS.booking.path}
            onClick={(e) => toRoom(e, "booking")}
            onFocus={() => prefetch("booking")}
          >
            Бесплатное пробное занятие <ArrowRight aria-hidden="true" />
          </a>

          <section data-fit className="jw-pat jw-p-wg" style={pat(533, 183, 244, 124)} aria-labelledby="jw-p-levels">
            <h2 id="jw-p-levels" className="jw-p-title">Уровни и маршруты</h2>
          </section>
          <ul className="jw-p-list">
            {LEVELS.map((l) => (
              <li key={l.name}>
                <a
                  className="jw-pat jw-p-lv"
                  style={pat(l.px - 12, l.py - 18, 108, 36)}
                  href={ROOMS.bookshop.path}
                  aria-label={`${l.name}: ${l.hint}`}
                  onClick={(e) => { wantCourse.current = l.course; toRoom(e, "bookshop") }}
                  onFocus={() => prefetch("bookshop")}
                >
                  {l.name}
                </a>
              </li>
            ))}
          </ul>

          <section data-fit className="jw-pat jw-p-wg" style={pat(533, 323, 244, 197)} aria-labelledby="jw-p-isles">
            <h2 id="jw-p-isles" className="jw-p-title">Островки студии</h2>
          </section>
          <ul className="jw-p-list">
            {MAP.map((m) => {
              const at = PHONE_MAP[m.room]
              return at ? (
                <li key={m.room}>
                  <a
                    className="jw-pat jw-p-pin"
                    style={pat(at[0] - 24, at[1] - 22, 48, 44)}
                    href={ROOMS[m.room].path}
                    aria-label={`${m.name}: ${m.hint}`}
                    onClick={(e) => toRoom(e, m.room)}
                    onFocus={() => prefetch(m.room)}
                  />
                </li>
              ) : null
            })}
          </ul>

          <a
            ref={(el) => { navLinks.current["p:try"] = el }}
            className="jw-pat jw-p-wg jw-p-pf" data-fit
            style={pat(557, 535, 216, 170)}
            href={ROOMS.cafe.path}
            aria-label="Интерактивная платформа: пробное задание"
            onClick={(e) => toRoom(e, "cafe")}
            onFocus={() => prefetch("cafe")}
          >
            <span className="jw-p-title">Платформа</span>
            <span className="jw-p-go">Пробное задание <ArrowRight aria-hidden="true" /></span>
          </a>

          <nav className="jw-p-dock" aria-label="Быстрые ссылки">
            {PHONE_DOCK.map((d) => (
              <a
                key={d.key}
                ref={(el) => { navLinks.current["p:" + d.key] = el }}
                className="jw-pat jw-p-btn" data-fit
                style={pat(d.at[0] - d.at[2] / 2, d.at[1] - d.at[3] / 2, d.at[2], d.at[3])}
                href={d.room ? ROOMS[d.room].path : "#contact"}
                onClick={d.room ? (e) => toRoom(e, d.room as Room) : undefined}
                onFocus={d.room ? () => prefetch(d.room as Room) : undefined}
              >
                {d.label}
              </a>
            ))}
          </nav>
        </div>

        <div ref={view} className="jw-view">
        <div ref={camera} className="jw-camera">
          <div ref={scene} className="jw-scene">
            <div ref={isle} className="jw-arch">
              {/* the panorama on a computer; on a phone the vertical vitrine */}
              <picture>
                <source
                  media={DESKTOP}
                  srcSet="/world/panorama.webp 1344w, /world/panorama@2x.webp 2688w, /world/panorama@3x.webp 4032w"
                  sizes="min(100vw, 178svh)"
                  width={PIC_W}
                  height={PIC_H}
                />
                <img
                  className="jw-layer"
                  src="/world/phone-vitrine.webp"
                  srcSet="/world/phone-vitrine.webp 864w, /world/phone-vitrine@2x.webp 1728w, /world/phone-vitrine@3x.webp 2592w"
                  sizes="109vw"
                  alt="Стеклянная панель студии LexIvrit над морем: островки с маяком, виллами, школой и кафе, соединённые мостиками; на террасе сидит лисичка Little Ember"
                  width={PH_W}
                  height={PH_H}
                  fetchPriority="high"
                  decoding="async"
                  draggable={false}
                />
              </picture>
              {GLOWS.map((g) => (
                <span key={`${g.x}-${g.y}`} className="jw-glow" aria-hidden="true" style={{ "--x": g.x, "--y": g.y, "--r": g.r, "--t": g.t } as CSSProperties} />
              ))}
              <nav aria-label="Острова архипелага">
                {ISLES.map((p) => (
                  <div key={p.room} className="jw-place" data-phone={p.pbox ? undefined : "none"}>
                    <a
                      className="jw-hit"
                      href={ROOMS[p.room].path}
                      tabIndex={-1}
                      aria-hidden="true"
                      onClick={(e) => toRoom(e, p.room)}
                      onPointerEnter={() => prefetch(p.room)}
                      style={{
                        "--x0": p.box[0], "--y0": p.box[1], "--x1": p.box[2], "--y1": p.box[3],
                        ...(p.pbox && { "--px0": p.pbox[0], "--py0": p.pbox[1], "--px1": p.pbox[2], "--py1": p.pbox[3] }),
                      } as CSSProperties}
                    />
                    <a
                      className="jw-sign"
                      href={ROOMS[p.room].path}
                      aria-label={`${p.name}: ${p.about}`}
                      onClick={(e) => toRoom(e, p.room)}
                      onPointerEnter={() => prefetch(p.room)}
                      onFocus={() => prefetch(p.room)}
                      style={{ "--x": p.x, "--y": p.y, "--line": p.line } as CSSProperties}
                    >
                      <p.Icon aria-hidden="true" strokeWidth={1.5} />
                      {p.name}
                    </a>
                  </div>
                ))}
              </nav>
            </div>
          </div>
        </div>
        </div>
      </section>

      {room && (
        <div
          ref={shop}
          className={`jw-shop jw-room-${room}`}
          data-room={room}
          data-side={ROOMS[room].panel.side}
          role="region"
          aria-labelledby={`jw-${room}-title`}
          style={{
            "--p-at": `${ROOMS[room].panel.at}%`, "--p-top": `${ROOMS[room].panel.top}%`, "--p-w": `${ROOMS[room].panel.w}%`,
            "--back": `${ROOMS[room].back}%`, "--focus": `${ROOMS[room].focus}% 50%`,
          } as CSSProperties}
          data-arriving={shown === room ? undefined : ""}
        >
          <div className="jw-shop-scene">
            {/* The room, a picture under the real glass panel. display: contents keeps the box the img's own,
                so the camera and the CSS still move the img itself */}
            <picture style={{ display: "contents" }}>
              <source type="image/avif" srcSet={roomAvifSet(ROOMS[room].img)} sizes={ROOM_SIZES} />
              <img ref={shopImg} className="jw-shop-img" src={ROOMS[room].img} srcSet={roomSrcSet(ROOMS[room].img)} sizes={ROOM_SIZES} alt="" width={1672} height={941} decoding="async" draggable={false} />
            </picture>
            {ROOMS[room].glows.map(([x, y, r], i) => (
              <span key={`${x}-${y}`} className="jw-lamp" aria-hidden="true" style={{ "--x": `${x}%`, "--y": `${y}%`, "--r": `${r}%`, "--t": `${3.4 + i * 1.3}s` } as CSSProperties} />
            ))}

            <div ref={panel} className="jw-shop-panel-wrap">
              <div className="jw-shop-panel">
                {room === "bookshop" ? (
                  <>
                    <h1 id="jw-bookshop-title" className="jw-shop-title" tabIndex={-1}>Курсы иврита</h1>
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
                                href="/trial"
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
                      <Link className="jw-btn" href="/trial" onClick={(e) => { e.preventDefault(); toTrial() }}>
                        Бесплатное пробное занятие
                      </Link>
                    </div>
                  </>
                ) : room === "cafe" ? (
                  <CafeLesson onTrial={toTrial} onHow={() => moveTo("lessons")} />
                ) : room === "library" ? (
                  <PlatformRoom features={content.platform} onCafe={toCafe} onTrial={toTrial} />
                ) : room === "lessons" ? (
                  <HowRoom steps={content.steps} onCafe={toCafe} onTrial={toTrial} />
                ) : room === "teacher" ? (
                  <TeacherRoom teacher={content.teacher} onTrial={toTrial} />
                ) : room === "reception" ? (
                  <Reception prices={prices} onTrial={toTrial} />
                ) : room === "lounge" ? (
                  <FaqRoom faq={content.faq} onTrial={toTrial} />
                ) : room === "translations" ? (
                  <TranslationsRoom inquiry={inquiry} />
                ) : room === "study" ? (
                  <CabinetRoom onTrial={toTrial} />
                ) : (
                  <TrialRoom inquiry={inquiry} />
                )}
              </div>
            </div>

            <Link className="jw-back" href="/" onClick={(e) => { e.preventDefault(); toIsland() }}>
              <ArrowLeft aria-hidden="true" /> К островам
            </Link>
          </div>
          <div className="jw-shop-sound">{soundButton()}</div>
        </div>
      )}
    </div>
  )
}
