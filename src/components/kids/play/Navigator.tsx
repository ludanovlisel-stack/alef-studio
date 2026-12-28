"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import { arrived, drive, TURNS, type Car, type NavigatorPlay, type Turn } from "@/lib/mission-play"
import { chime } from "../sound"
import { paper, Slip, Speaker, Task, useGain, Words } from "./mission"
import { Cover, Finish, paperBtn, Phrase, PlayFrame, sandBtn, useVoice } from "./shared"

const ARROW: Record<Turn, string> = { straight: "⬆️", right: "➡️", left: "⬅️" }

/** The driver looks at the road, the child — at the map: right and left are the car's, not the child's */
export function Navigator({ play }: { play: NavigatorPlay }) {
  const [at, setAt] = useState(-2) // -2 cover, -1 words, then the rides, then the end
  const [car, setCar] = useState<Car>({ at: [0, 0], dir: 0 })
  const [done, setDone] = useState(0)
  const [slip, setSlip] = useState("")
  const [clean, setClean] = useState(true)
  const gain = useGain(), voice = useVoice()
  const ride = play.rides[at]
  const here = !!ride && arrived(play, ride, car)

  function go(n: number) {
    const r = play.rides[n]
    setAt(n); setDone(0); setSlip(""); setClean(true)
    if (r) setCar({ at: r.from, dir: r.dir })
    window.scrollTo({ top: 0 })
  }
  function order(t: Turn) {
    if (here) return
    if (ride.route && ride.route[done] !== t) { chime(false); setClean(false); setSlip("Пассажир сказал другое. Перечитай его слова."); return }
    const next = drive(play, ride, car, t)
    if (!next) { chime(false); setClean(false); setSlip("Туда не проехать. Поверни в другую сторону."); return }
    setCar(next); setDone(done + 1); setSlip("")
    if (!arrived(play, ride, next)) { voice(play.turns[t].he); return }
    chime(true); gain(clean)
    if (!ride.route) gain(clean) // finding the way alone is worth two
  }

  if (at === -2) return (
    <PlayFrame scene="city" title={play.title} progress={null}>
      <Cover kind="Игра с картой" title={play.title} text={play.intro} art={<span className="block text-[150px] leading-none sm:text-[190px]" aria-hidden="true">🚕</span>}><button type="button" className={sandBtn} onClick={() => go(-1)}>Сесть в такси</button></Cover>
    </PlayFrame>
  )
  if (at === -1) return <PlayFrame scene="city" title={play.title} progress={0}><Words words={play.words} go="Открыть карту" onNext={() => go(0)} /></PlayFrame>
  if (!ride) return (
    <PlayFrame scene="city" title={play.title} progress={1}>
      <Finish title="Приехали!" text={play.end.ru} onAgain={() => go(-2)}>
        <p className="mt-4 text-[44px] leading-tight" aria-hidden="true">{play.rides.map((r) => r.emoji).join(" ")}</p>
        <div className="mt-2 flex justify-center"><Phrase say={play.end.line} center auto /></div>
      </Finish>
    </PlayFrame>
  )

  // the order of the buttons changes from ride to ride, so that the words are read and not remembered by their place
  const buttons = TURNS.map((_, i) => TURNS[(i + at) % 3])
  return (
    <PlayFrame scene="city" title={play.title} progress={at / play.rides.length}>
      <div className="grid flex-1 items-center gap-4 lg:grid-cols-[1fr_minmax(0,560px)] lg:gap-6">
        <section key={at} className={cn(paper, "max-lg:p-4")} aria-live="polite">
          <Speaker name={ride.name} emoji={ride.emoji}><Phrase key={String(here)} say={here ? ride.arrive : ride.line} auto /></Speaker>
          {here
            ? <button type="button" className={cn(sandBtn, "mt-5 w-full")} onClick={() => go(at + 1)}>{at + 1 < play.rides.length ? "Следующий пассажир" : "Закончить смену"}</button>
            : <>
                <Task>{ride.route ? `Веди машину так, как говорит пассажир: ${done} из ${ride.route.length}` : "Найди это место на карте и проложи дорогу"}</Task>
                <div className="mt-4 grid grid-cols-3 gap-2 lg:gap-3">
                  {buttons.map((t) => (
                    <button key={t} type="button" onClick={() => order(t)} className="ds-press flex min-h-16 flex-col items-center justify-center rounded-2xl bg-[#0c4a75] px-1 py-2 text-white">
                      <span lang="he" dir="rtl" className="font-hebrew text-[23px] font-semibold leading-tight sm:text-[28px]">{play.turns[t].he}</span>
                      {at === 0 && <span aria-hidden="true" className="text-[20px]">{ARROW[t]}</span>}
                    </button>
                  ))}
                </div>
                {!ride.route && done > 0 && <button type="button" className={cn(paperBtn, "mt-3 w-full border-2 border-[#d9b98a]")} onClick={() => { setCar({ at: ride.from, dir: ride.dir }); setDone(0); setSlip("") }}>Вернуться к началу</button>}
              </>}
          <Slip>{slip}</Slip>
        </section>
        <CityMap play={play} car={car} />
      </div>
    </PlayFrame>
  )
}

const px = (n: number) => 50 + n * 100
function CityMap({ play, car }: { play: NavigatorPlay; car: Car }) {
  const n = play.size, end = px(n - 1), lines = Array.from({ length: n }, (_, i) => px(i))
  const pic = (he: string) => play.words.find((w) => w.he === he)
  return (
    <svg viewBox={`0 0 ${n * 100} ${n * 100}`} className="mx-auto w-full max-w-[min(560px,calc(100dvh-120px))] rounded-[28px] shadow-xl max-lg:max-w-[420px]" role="img" aria-label={`Карта города: ${play.places.map((x) => pic(x.word)?.ru).join(", ")}`}>
      <rect width={n * 100} height={n * 100} fill="#8fc98b" />
      {lines.slice(0, -1).flatMap((x, i) => lines.slice(0, -1).map((y, k) => (
        <g key={`${i}-${k}`}><rect x={x + 24} y={y + 24} width="52" height="52" rx="10" fill={["#f3d9ae", "#7dbb79", "#e9c2a4", "#a9d6a0"][(i * 3 + k) % 4]} />{(i + k) % 3 === 1 && <circle cx={x + 50} cy={y + 50} r="13" fill="#4c9552" />}</g>
      )))}
      <g stroke="#5d6675" strokeWidth="34" strokeLinecap="round">{lines.map((v) => <g key={v}><path d={`M50 ${v}H${end}`} /><path d={`M${v} 50V${end}`} /></g>)}</g>
      <g stroke="#f7f3e4" strokeWidth="3" strokeDasharray="10 12">{lines.map((v) => <g key={v}><path d={`M50 ${v}H${end}`} /><path d={`M${v} 50V${end}`} /></g>)}</g>
      {play.works.map(([x, y]) => <text key={`${x}-${y}`} x={px(x)} y={px(y)} fontSize="48" textAnchor="middle" dominantBaseline="central">🚧</text>)}
      {play.places.map((p) => <g key={p.word}><circle cx={px(p.at[0])} cy={px(p.at[1])} r="40" fill="#fff8ea" stroke="#c98b43" strokeWidth="5" /><text x={px(p.at[0])} y={px(p.at[1])} fontSize="46" textAnchor="middle" dominantBaseline="central">{pic(p.word)?.emoji}</text></g>)}
      <g className="lx-play-car" style={{ transform: `translate(${px(car.at[0])}px, ${px(car.at[1])}px) rotate(${car.dir * 90}deg)` }}>
        <rect x="-19" y="-32" width="38" height="64" rx="12" fill="#f9c22b" stroke="#2b1d12" strokeWidth="3" />
        <rect x="-13" y="-19" width="26" height="14" rx="4" fill="#23415c" /><rect x="-13" y="14" width="26" height="9" rx="3" fill="#23415c" />
        <rect x="-9" y="-1" width="18" height="9" rx="2" fill="#2b1d12" /><circle cx="-12" cy="-29" r="4" fill="#fff" /><circle cx="12" cy="-29" r="4" fill="#fff" />
      </g>
    </svg>
  )
}
