"use client"

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react"
import Link from "next/link"
import { signOut } from "next-auth/react"
import { Check, ChevronRight, LogOut, Trophy } from "lucide-react"
import { LogoMark } from "@/components/brand/Logo"
import { cn } from "@/lib/utils"
import { STAGES, parseResume, readResume } from "./resume"

/** The child's first name, handed down by MissionsShell */
export const MissionsNameContext = createContext("")

/** One painted scene behind all missions (the teacher's picture: a Jaffa square by the sea, 1672×941, upscaled) */
const SCENE = "image-set(url(/missions/scene.webp) 1x, url(/missions/scene@2x.webp) 2x)"

export interface MissionsHomeData {
  level: number
  levelName: string
  totalXp: number
  /** 0–100 toward the next level */
  pct: number
  /** XP left to the next level; null on the last one */
  toNext: number | null
  missions: Array<{ id: string; title: string; place: string | null; emoji: string; scene: string; /** What kind of game it is; without it — the six stages */ game?: string | null; done: { xp: number; record: number } | null }>
  nextId: string | null
  /** Play lessons for this age: a case, a shop, a race */
  plays?: Array<{ id: string; title: string; emoji: string; name: string; done: boolean }>
}

const noSubscribe = () => () => {}

/** The 9–12 cabinet after the teacher's reference: the mission's scene full screen, the list on the left, the card on the right */
export function MissionsHome({ data, banner }: { data: MissionsHomeData; banner?: React.ReactNode }) {
  const firstName = useContext(MissionsNameContext)
  const [picked, setPicked] = useState(data.nextId ?? data.missions[0]?.id ?? null)
  const index = data.missions.findIndex((m) => m.id === picked)
  const m = index >= 0 ? data.missions[index] : null
  // where the child stopped in this mission, kept in this browser by the mission itself
  const savedRaw = useSyncExternalStore(noSubscribe, () => (m ? readResume(m.id) : null), () => null)
  const saved = m && !m.done && !m.game ? parseResume(savedRaw) : null

  return (
    <div className="relative min-h-dvh pb-8">
      {/* The page heading for screen readers and search; the painted scene already says it visually */}
      <h1 className="sr-only">Миссии</h1>
      {/* the scene of the chosen mission behind everything */}
      <div className="lx-mis-scene" aria-hidden="true" style={{ backgroundImage: SCENE }} />

      <TopBar firstName={firstName} data={data} />

      <div className="lx-mis-stage mx-auto grid max-w-[1600px] gap-5 px-3 sm:px-5 lg:grid-cols-[minmax(300px,380px)_1fr_minmax(380px,500px)] lg:items-start">
        {/* the route as a little map, top right on a wide screen */}
        <MiniMap data={data} picked={picked} />

        {/* the chosen mission */}
        <section className="lx-glass lx-mis-card p-5 sm:p-6 lg:col-start-3 lg:row-start-2 lg:self-end" aria-labelledby="mis-card-title">
          {m ? (
            <>
              <p className="flex justify-center lg:-mt-10">
                <span className="lx-mis-chip">Миссия {index + 1}</span>
              </p>
              <div className="mt-3 flex items-start gap-4">
                {artOf(m) ? <MissionArt m={m} i={index} className="h-16 w-20 shrink-0" /> : <span className="lx-mis-icon" aria-hidden="true">{m.emoji}</span>}
                <div className="min-w-0">
                  <h2 id="mis-card-title" style={{ fontFamily: "var(--font-sans)", fontSizeAdjust: "none" }} className="text-[22px] font-bold leading-tight text-lx-text text-balance sm:text-[26px]">{m.title}</h2>
                  {m.scene && <p className="mt-1 text-[15px] leading-snug text-lx-text/90">{m.scene}</p>}
                </div>
              </div>
              <hr className="my-4 border-white/20" />
              {m.game ? <p className="text-[17px] font-semibold text-lx-sand">{m.game}</p> : <ul className="grid gap-2" aria-label="Части миссии">
                {STAGES.map((name, i) => {
                  const ok = !!m.done || (saved ? i < saved.stage : false)
                  return (
                    <li key={name} className="flex items-center gap-3 text-[16px] text-lx-text">
                      <span className={cn("lx-mis-box", ok && "lx-mis-box-on")} aria-hidden="true">{ok && <Check className="h-4 w-4" strokeWidth={3} />}</span>
                      {name}
                      <span className="sr-only">{ok ? " — пройдено" : ""}</span>
                    </li>
                  )
                })}
              </ul>}
              {m.done && <p className="mt-4 text-sm text-[#9fe3c4]">Пройдена · {m.done.xp} XP{!m.game && ` · рекорд ${m.done.record}`}</p>}
              <Link href={`/student/missions/${m.id}`} className="lx-btn-sand ds-press mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-full text-[18px] font-bold">
                {m.done ? "Пройти ещё раз" : saved ? `Продолжить: ${STAGES[saved.stage]}` : "Начать миссию"} <ChevronRight className="h-5 w-5" strokeWidth={3} />
              </Link>
            </>
          ) : (
            <p id="mis-card-title" className="text-lx-muted">Скоро здесь появятся миссии.</p>
          )}
        </section>

        {/* all missions */}
        <section className="lx-glass p-4 sm:p-5 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:flex lg:max-h-[calc(100dvh-150px)] lg:flex-col lg:self-start" aria-labelledby="mis-list-title">
          <h2 id="mis-list-title" className="text-center font-display text-[30px] leading-tight text-lx-text sm:text-[34px]">{data.plays?.length ? "Мои уроки" : "Мои миссии"}</h2>
          <div className="lx-mis-scroll mt-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:p-1 lg:pe-2">
          {!!data.plays?.length && (
            <>
              <h3 className="mb-2 text-[17px] font-semibold text-lx-sand">Игры</h3>
              <ul className="mb-5 grid gap-3">
                {data.plays.map((p) => (
                  <li key={p.id}>
                    <Link href={`/student/kids/${p.id}`} className="lx-mis-row ds-press flex w-full items-center gap-3 p-2.5 pe-4">
                      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#fff3da] text-[32px] leading-none" aria-hidden="true">{p.emoji}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[17px] font-semibold leading-snug text-lx-text text-balance">{p.title}</span>
                        <span className="block text-[15px] text-lx-text/85">{p.name}</span>
                      </span>
                      {p.done
                        ? <span className="lx-mis-ok" role="img" aria-label="пройдена"><Check className="h-5 w-5" strokeWidth={3} /></span>
                        : <ChevronRight className="h-6 w-6 shrink-0 text-[#f1cf9c]" aria-hidden="true" />}
                    </Link>
                  </li>
                ))}
              </ul>
              <h3 className="mb-2 text-[17px] font-semibold text-lx-sand">Миссии</h3>
            </>
          )}
          <ul className="grid gap-3">
            {data.missions.map((x, i) => {
              const on = x.id === picked
              return (
                <li key={x.id}>
                  <button
                    type="button"
                    onClick={() => setPicked(x.id)}
                    aria-pressed={on}
                    className={cn("lx-mis-row ds-press flex w-full items-center gap-3 p-2.5 pe-4 text-start", on && "lx-mis-row-on")}
                  >
                    <MissionArt m={x} i={i} className="h-[72px] w-[108px] shrink-0" />
                    <span className="min-w-0 flex-1 text-[17px] font-semibold leading-snug text-lx-text text-balance">{x.title}</span>
                    {x.done ? (
                      <span className="lx-mis-ok" aria-label="пройдена"><Check className="h-5 w-5" strokeWidth={3} /></span>
                    ) : on ? (
                      <ChevronRight className="h-6 w-6 shrink-0 text-[#f1cf9c]" aria-hidden="true" />
                    ) : (
                      <span className="lx-mis-box" aria-hidden="true" />
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
          </div>
          {banner}
        </section>

      </div>
    </div>
  )
}

const ISLES = ["isle-studio", "isle-house", "isle-shop", "isle-cafe", "isle-gazebo", "isle-arches", "isle-library"] as const

/**
 * The teacher's pictures of the missions (public/missions/art-*, transparent), matched by the mission's place or
 * title; a mission without its own picture shows an island of the home page with its emoji.
 */
const ART: Array<{ match: RegExp; name: string }> = [
  // the first match wins: narrower topics come before wider ones («зоопарк» before «парк», «рынок» before «обед»)
  { match: /день рождени|торт|именин/i, name: "birthday" },
  { match: /зоопарк|животн|звер/i, name: "zoo" },
  { match: /аэропорт|прил[её]т|самол[её]т/i, name: "airport" },
  { match: /поезд|электричк|железн/i, name: "train" },
  { match: /автобус|вокзал|остановк/i, name: "bus" },
  { match: /рын|шук|кармел|фрукт/i, name: "market" },
  { match: /магазин|супермаркет|покупк|продукт/i, name: "shop" },
  { match: /кафе|ресторан|фалафел|меню|пицц|обед|ужин|завтрак/i, name: "cafe" },
  { match: /врач|доктор|больниц|аптек|болит|здоров/i, name: "doctor" },
  { match: /школ|класс|учител|парт[аеуы]/i, name: "school" },
  { match: /гостиниц|отел/i, name: "hotel" },
  { match: /экскурс|музе|иерусалим|старый город|достопримечат/i, name: "excursion" },
  { match: /праздн|шаббат|ханук|песах|пурим|суккот|рош/i, name: "holiday" },
  { match: /спорт|футбол|мяч|баскетбол|бассейн|плаван/i, name: "sport" },
  { match: /погод|одежд|дожд|зонт|холодн|жарк|зим[аы]|лет[оа](?![а-яё])/i, name: "weather" },
  { match: /парк|площадк|прогулк/i, name: "park" },
  { match: /мор|пляж|лодк|парус|яфф/i, name: "boat" },
  { match: /дом(?:а|у|ой)?(?![а-яё])|семь|комнат|квартир/i, name: "home" },
  { match: /друз|друг|подруг|знаком/i, name: "friends" },
]
function artOf(m: { title: string; place: string | null }) {
  return ART.find((a) => a.match.test(`${m.title} ${m.place ?? ""}`))?.name ?? null
}

/** The mission's picture, or the island with the emoji in the corner */
function MissionArt({ m, i, className }: { m: { title: string; place: string | null; emoji: string }; i: number; className: string }) {
  const art = artOf(m)
  if (art) return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/missions/art-${art}.webp`} srcSet={`/missions/art-${art}.webp 240w, /missions/art-${art}@2x.webp 480w`} sizes="120px"
      alt="" aria-hidden="true" className={cn("object-contain drop-shadow-[0_6px_8px_rgba(6,26,46,0.35)]", className)}
    />
  )
  return (
    <span className={cn("lx-mis-thumb", className)} style={{ backgroundImage: `url(/missions/${ISLES[i % ISLES.length]}.webp)` }} aria-hidden="true">
      <span className="lx-mis-emoji">{m.emoji}</span>
    </span>
  )
}

function TopBar({ firstName, data }: { firstName: string; data: MissionsHomeData }) {
  return (
    <header className="lx-glass lx-mis-bar mx-3 mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:mx-5 sm:px-5 lg:flex-nowrap">
      <span className="hidden items-center gap-2 text-lx-sand xl:flex">
        <LogoMark className="h-9 w-9" />
        <span className="font-display text-[28px] font-semibold text-lx-cream">LexIvrit</span>
      </span>
      <span className="lx-mis-sep hidden xl:block" aria-hidden="true" />
      <span className="flex items-center gap-2.5">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[linear-gradient(160deg,#fbe2b8,#e2ad6c)] font-hebrew text-[20px] text-[#3a230e]" aria-hidden="true">א</span>
        <span className="text-[17px] font-semibold text-lx-text">{firstName}</span>
      </span>
      <span className="lx-mis-sep hidden lg:block" aria-hidden="true" />
      <div className="order-last flex w-full min-w-0 items-center gap-3 lg:order-none lg:w-auto lg:flex-1">
        <span className="shrink-0 text-[15px] font-semibold text-lx-text sm:text-[17px]">Уровень {data.level} · {data.levelName}</span>
        <div
          className="h-2.5 min-w-[60px] flex-1 overflow-hidden rounded-full bg-white/15"
          role="progressbar" aria-valuenow={data.pct} aria-valuemin={0} aria-valuemax={100}
          aria-label={data.toNext !== null ? `До следующего уровня ${data.toNext} XP` : "Последний уровень"}
        >
          <div className="h-full rounded-full bg-[linear-gradient(180deg,#fbe2b8,#ecbf83_55%,#e2ad6c)]" style={{ width: `${Math.max(3, data.pct)}%` }} />
        </div>
        <span className="shrink-0 text-[15px] font-bold text-lx-text sm:text-[17px]">{data.totalXp} XP</span>
      </div>
      <span className="ms-auto flex items-center gap-2 lg:ms-0">
        <Achievements data={data} />
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="lx-btn-ghost ds-press inline-flex h-11 items-center gap-2 rounded-full px-4 text-[15px] font-medium"
        >
          <LogOut className="h-4 w-4" /> Выйти
        </button>
      </span>
    </header>
  )
}

/** Badges for finished missions, in a little panel under the button */
function Achievements({ data }: { data: MissionsHomeData }) {
  const ref = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const close = (e: MouseEvent | KeyboardEvent) => {
      const d = ref.current
      if (!d?.open) return
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !d.contains(e.target as Node)) d.open = false
    }
    document.addEventListener("click", close)
    document.addEventListener("keydown", close)
    return () => { document.removeEventListener("click", close); document.removeEventListener("keydown", close) }
  }, [])
  const got = data.missions.filter((m) => m.done).length
  return (
    <details ref={ref} className="relative">
      <summary className="lx-btn-ghost ds-press inline-flex h-11 cursor-pointer list-none items-center gap-2 rounded-full px-4 text-[15px] font-medium [&::-webkit-details-marker]:hidden">
        <Trophy className="h-4 w-4 text-[#f1cf9c]" aria-hidden="true" /> <span className="max-sm:sr-only">Достижения</span>
      </summary>
      <div className="lx-glass lx-mis-pop absolute end-0 top-full z-30 mt-2 w-[min(320px,86vw)] p-4">
        <p className="text-[15px] font-semibold text-lx-text">Значки: {got} из {data.missions.length}</p>
        <ul className="mt-3 flex flex-wrap gap-3">
          {data.missions.map((m, i) => (
            <li key={m.id} title={m.title} className="lx-mis-badge" data-off={m.done ? undefined : ""} style={artOf(m) ? undefined : { backgroundImage: `url(/missions/${ISLES[i % ISLES.length]}.webp)` }}>
              {artOf(m) ? <MissionArt m={m} i={i} className="absolute inset-1.5 h-[calc(100%-12px)] w-[calc(100%-12px)]" /> : <span className="lx-mis-emoji" aria-hidden="true">{m.emoji}</span>}
              <span className="sr-only">{m.title}: {m.done ? "получен" : "ещё впереди"}</span>
            </li>
          ))}
        </ul>
      </div>
    </details>
  )
}

/** The route drawn small: a dot per mission along a dashed line, the chosen one marked */
function MiniMap({ data, picked }: { data: MissionsHomeData; picked: string | null }) {
  const n = data.missions.length
  if (n < 2) return null
  const pts = data.missions.map((_, i) => ({ x: 24 + (i * 232) / (n - 1), y: 62 + Math.sin(i * 1.6) * 26 }))
  const d = pts.map((p, i) => (i ? `L${p.x} ${p.y}` : `M${p.x} ${p.y}`)).join(" ")
  return (
    <div className="lx-glass lx-mis-map hidden lg:block" aria-hidden="true">
      <svg viewBox="0 0 280 124" className="h-full w-full">
        <path d={d} fill="none" stroke="#fff6e2" strokeWidth="2.5" strokeDasharray="2 7" strokeLinecap="round" />
        {data.missions.map((m, i) => {
          const on = m.id === picked
          return (
            <g key={m.id} transform={`translate(${pts[i].x} ${pts[i].y})`}>
              <circle r={on ? 17 : 13} fill={m.done ? "#3f9c7e" : on ? "#f1cf9c" : "rgba(14,50,86,0.85)"} stroke={on ? "#fff1d4" : "rgba(220,240,255,0.7)"} strokeWidth="2" />
              <text textAnchor="middle" dominantBaseline="central" fontSize={on ? 16 : 13}>{m.emoji}</text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
