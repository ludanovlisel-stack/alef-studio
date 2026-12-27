"use client"

import { Fragment, useState } from "react"
import { cn } from "@/lib/utils"
import { stableShuffle } from "@/lib/shuffle"
import { PAINT_PARTS, PAINTS, type PaintPart, type PaintPlay } from "@/lib/kids-play"
import { chime } from "../sound"
import { Cover, Finish, paperBtn, Phrase, PlayFrame, sandBtn } from "./shared"

const SHAPES: Record<PaintPart, React.ReactNode> = {
  sun: <><path d="M520 26v-18M520 154v-18M456 81h-18M602 81h-18M475 36l-12-12M577 138l-12-12M565 36l12-12M463 138l12-12" strokeLinecap="round" /><circle cx="520" cy="81" r="42" /></>,
  balloon: <><path d="M96 154c-34-20-52-44-52-74a52 54 0 0 1 104 0c0 30-18 54-52 74z" /><path d="M84 168h24l-4 22H88z" /></>,
  sea: <path d="M-8 300c40-16 70 12 110 0s70-12 110 0 70 12 110 0 70-12 110 0 70 12 110 0 46-10 96-2v112H-8z" />,
  boat: <path d="M420 330h170c-6 32-24 50-52 50h-68c-26 0-44-18-50-50z" />,
  sail: <path d="M500 178v138h-72c34-34 58-80 72-138zM512 196c34 34 54 74 60 120h-60z" />,
  walls: <path d="M178 196h170v124H178z" />,
  roof: <path d="M152 200 263 112l111 88z" />,
  door: <path d="M240 320v-62a23 23 0 0 1 46 0v62z" />,
  tree: <path d="M108 250c-30 2-44-20-34-40-8-24 14-42 34-36 14-20 46-16 52 8 20 8 20 40-2 48-6 18-34 26-50 20z" />,
  flowers: <>{[[196, 306], [218, 312], [312, 306], [334, 312]].map(([x, y]) => <g key={x}>{[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={x + 8 * Math.cos((a * Math.PI) / 180)} cy={y + 8 * Math.sin((a * Math.PI) / 180)} r="6" />)}</g>)}</>,
}
// from the far to the near, so the near one is on top
const ORDER: PaintPart[] = ["sun", "balloon", "sea", "tree", "walls", "roof", "door", "flowers", "boat", "sail"]

function Picture({ fill, ask, onPart }: { fill: Partial<Record<PaintPart, string>>; ask?: PaintPart; onPart?: (p: PaintPart) => void }) {
  return (
    <svg viewBox="0 0 630 400" className="block w-full rounded-[22px] bg-[#fdf6e6]" role={onPart ? "group" : "img"} aria-label="Остров с домом, лодкой и морем">
      {ORDER.map((p) => (
        <Fragment key={p}>
          {p === "tree" && <g stroke="#4a3a2c" strokeWidth="4"><path d="M28 334c24-40 352-44 384 0-40 34-340 34-384 0z" fill="#f1dcae" /><path d="M112 240h16v78h-16z" fill="#a9784a" /></g>}
          <g fill={fill[p] ?? "#efe4cc"} stroke="#4a3a2c" strokeWidth="4" strokeLinejoin="round" className={cn(ask === p && "lx-play-ask", onPart && "cursor-pointer focus-visible:outline-4 focus-visible:outline-[#0c4a75]")}
            {...(onPart && { role: "button", tabIndex: 0, "aria-label": `Покрасить ${PAINT_PARTS[p]}`, onClick: () => onPart(p), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPart(p) } } })}>
            {SHAPES[p]}
          </g>
        </Fragment>
      ))}
      <path d="M506 172v158" stroke="#4a3a2c" strokeWidth="6" />
      <circle cx="278" cy="288" r="3.5" fill="#4a3a2c" />
      <g fill="#cfe6f4" stroke="#4a3a2c" strokeWidth="4"><path d="M196 222h32v34h-32zM300 222h32v34h-32z" /></g>
    </svg>
  )
}

/** An island without colours: the child hears a colour and paints the part that blinks; then paints freely */
export function Paint({ play }: { play: PaintPlay }) {
  const [at, setAt] = useState(-1)
  const [fill, setFill] = useState<Partial<Record<PaintPart, string>>>({})
  const [right, setRight] = useState(false)
  const [wrong, setWrong] = useState<string | null>(null)
  const [brush, setBrush] = useState<string | null>(null)
  const [jars] = useState(() => stableShuffle(play.words, true))
  const total = play.asks.length + 1
  const ask = play.asks[at], own = at === play.asks.length
  const word = (he: string) => play.words.find((w) => w.he === he)
  const paint = (he: string) => PAINTS[word(he)?.emoji ?? ""] ?? "#cccccc"
  const held = brush ? word(brush) : null

  function go(n: number) { setAt(n); setRight(false); setWrong(null); setBrush(null); if (n < 0 || n === play.asks.length) setFill({}); window.scrollTo({ top: 0 }) }
  function dip(he: string) {
    if (own) return setBrush(he)
    if (right) return
    if (he === ask.color) { chime(true); setRight(true); setWrong(null); setFill({ ...fill, [ask.part]: paint(he) }) } else { chime(false); setWrong(he) }
  }

  if (at < 0) return (
    <PlayFrame scene="tale" title={play.title} progress={null}>
      <Cover kind="Раскраска" title={play.title} text={play.intro} art={<div className="w-72 rounded-[26px] bg-[#fff8ea] p-2 shadow-xl sm:w-96"><Picture fill={{}} /></div>}>
        <button type="button" className={sandBtn} onClick={() => go(0)}>Взять краски</button>
      </Cover>
    </PlayFrame>
  )
  if (at >= total) return (
    <PlayFrame scene="tale" title={play.title} progress={1}>
      <Finish title="Какой красивый остров!" text="Покажи картинку взрослым и назови на иврите все цвета." onAgain={() => go(-1)}>
        <div className="mx-auto mt-4 max-w-md"><Picture fill={fill} /></div>
        {play.end && <div className="mt-4"><Phrase say={play.end} big center auto /></div>}
      </Finish>
    </PlayFrame>
  )
  return (
    <PlayFrame scene="tale" title={play.title} progress={at / total}>
      <div className="grid flex-1 content-start items-center gap-4 lg:grid-cols-[3fr_2fr] lg:content-center">
        <div className="lx-play-paper rounded-[28px] p-2 sm:p-3"><Picture fill={fill} ask={ask && !right ? ask.part : undefined} onPart={own ? (p) => { if (brush) { chime(true); setFill({ ...fill, [p]: paint(brush) }) } } : undefined} /></div>
        <section key={at} className="lx-play-paper kids-pop rounded-[28px] p-4 sm:p-6">
          {own ? (
            <>
              <p className="text-[18px] font-semibold">Теперь раскрась по-своему. Назови цвет на иврите, возьми краску и нажми на картинку.</p>
              <div className="mt-2 min-h-16">{held && <Phrase key={held.he} say={held} auto translation="none" />}</div>
            </>
          ) : (
            <>
              <p className="text-[18px] font-semibold">{right ? "Красиво! Скажи это вслух:" : `Покрась ${PAINT_PARTS[ask.part]}. Какой нужен цвет?`}</p>
              <div className="mt-2"><Phrase say={ask.line} big auto translation={right ? "shown" : "none"} /></div>
            </>
          )}
          <div className="mt-4 grid grid-cols-5 gap-2 sm:gap-3" role="group" aria-label="Краски">
            {jars.map((w) => (
              <button key={w.he} type="button" aria-label={w.ru} aria-pressed={own ? brush === w.he : undefined} onClick={() => dip(w.he)}
                className={cn("ds-press aspect-square min-h-12 rounded-full border-[3px] shadow-md", own && brush === w.he ? "scale-110 border-[#0c4a75] outline-4 outline-[#ffd48a]" : "border-[#4a3a2c]/50", wrong === w.he && "kids-shake opacity-50")} style={{ backgroundColor: PAINTS[w.emoji] }} />
            ))}
          </div>
          {wrong && <p className="mt-4 text-[17px] font-semibold text-[#a3341f]" role="status">Это {word(wrong)?.ru}: <span className="font-hebrew text-[21px]" lang="he" dir="rtl">{wrong}</span>. Послушай ещё раз.</p>}
          {right && <button type="button" className={cn(sandBtn, "mt-5 w-full")} onClick={() => go(at + 1)}>Дальше</button>}
          {own && <div className="mt-5 flex flex-wrap gap-3"><button type="button" className={cn(sandBtn, "flex-1")} onClick={() => go(at + 1)}>Картина готова</button><button type="button" className={cn(paperBtn, "border-2 border-[#d9b98a]")} onClick={() => setFill({})}>Стереть всё</button></div>}
        </section>
      </div>
    </PlayFrame>
  )
}
