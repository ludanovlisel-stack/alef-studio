"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import type { PathScene, PathsPlay } from "@/lib/mission-play"
import { paper, useGain, Words } from "./mission"
import { Art, Cover, Finish, Phrase, PlayFrame, sandBtn, useVoice } from "./shared"

/** A story that listens: what the child says in Hebrew is what happens next. There are no wrong phrases, only other endings */
export function Paths({ play }: { play: PathsPlay }) {
  const [at, setAt] = useState<"cover" | "words" | string>("cover")
  const [way, setWay] = useState<PathScene[]>([])
  const [said, setSaid] = useState<PathScene["choices"][number] | null>(null)
  const [found, setFound] = useState<string[]>([])
  const gain = useGain(), voice = useVoice()
  const scene = play.scenes.find((s) => s.id === at)
  const endings = play.scenes.filter((s) => s.end)

  function enter(id: string) {
    const next = play.scenes.find((s) => s.id === id)
    if (!next) return
    setAt(id); setSaid(null); setWay([...way, next])
    if (next.end && !found.includes(id)) setFound([...found, id])
    window.scrollTo({ top: 0 })
  }
  function restart() { setWay([play.scenes[0]]); setSaid(null); setAt(play.scenes[0].id); window.scrollTo({ top: 0 }) }

  if (at === "cover") return (
    <PlayFrame scene="beach" title={play.title} progress={null}>
      <Cover kind="История с выбором" title={play.title} text={play.intro} art={<Art name="boat" className="h-48 sm:h-60" />}><button type="button" className={sandBtn} onClick={() => setAt("words")}>На пляж!</button></Cover>
    </PlayFrame>
  )
  if (!scene) return <PlayFrame scene="beach" title={play.title} progress={0}><Words words={play.words} go="Начать историю" onNext={() => enter(play.scenes[0].id)} /></PlayFrame>
  if (scene.end) return (
    <PlayFrame scene="beach" title={play.title} progress={1}>
      <Finish title={scene.end} text={scene.ru} onAgain={restart}>
        <p className="mt-2 text-[84px] leading-none" aria-hidden="true">{scene.emoji}</p>
        <div className="mt-2 flex justify-center">{scene.lines.map((l) => <Phrase key={l.he} say={l} center auto />)}</div>
        <div className="mt-5 rounded-2xl bg-[#f6e3c3] p-4">
          <p className="text-[18px] font-semibold">Найдено концовок: {found.length} из {endings.length}</p>
          <ul className="mt-2 flex flex-wrap justify-center gap-3">
            {endings.map((e) => <li key={e.id} className={cn("flex h-16 w-16 items-center justify-center rounded-2xl text-[34px]", found.includes(e.id) ? "bg-[#d9f5e2]" : "bg-[#fffdf7]")} aria-label={found.includes(e.id) ? e.end : "ещё не найдена"}>{found.includes(e.id) ? e.emoji : "?"}</li>)}
          </ul>
          {found.length < endings.length && <p className="mt-2 text-[17px]">Пройди ещё раз и скажи что-нибудь другое.</p>}
        </div>
      </Finish>
    </PlayFrame>
  )

  return (
    <PlayFrame scene="beach" title={play.title} progress={way.length / 6}>
      <ol className="mb-3 flex flex-wrap justify-center gap-2" aria-label="Твой путь">{way.map((s) => <li key={s.id} className="lx-play-paper flex h-11 w-11 items-center justify-center rounded-full text-[22px]" aria-hidden="true">{s.emoji}</li>)}</ol>
      <div key={scene.id} className="grid flex-1 items-center gap-5 lg:grid-cols-2">
        <section className={cn(paper, "text-center")} aria-live="polite">
          <div className="flex items-end justify-center gap-2"><Art name={scene.art} className="h-36 sm:h-48" /><span className="text-[64px] leading-none sm:text-[84px]" aria-hidden="true">{scene.emoji}</span></div>
          <p className="mt-3 text-pretty text-[19px] leading-relaxed">{scene.ru}</p>
          {scene.lines.map((l) => <div key={l.he} className="mt-3 rounded-2xl bg-[#f6e3c3] px-4 py-3"><p className="text-[15px] font-semibold text-[#8a4b12]">{l.who}</p><Phrase say={l} center auto={!said} /></div>)}
        </section>
        <section className={paper}>
          <h2 className="text-[20px] font-semibold">{said ? "Скажи это вслух!" : "Что ты скажешь? От этого зависит, что будет дальше"}</h2>
          {said
            ? <div className="mt-4"><Phrase key={said.he} say={said} big center translation="shown" /><button type="button" className={cn(sandBtn, "mt-5 w-full")} onClick={() => enter(said.to)}>Что было дальше?</button></div>
            : <ul className="mt-4 space-y-4">
                {scene.choices.map((c) => (
                  <li key={c.he} className="rounded-2xl bg-[#dcecf8] p-4">
                    <Phrase say={c} />
                    <button type="button" aria-label={`Сказать: ${c.he}`} className={cn(sandBtn, "mt-2 min-h-12 w-full")} onClick={() => { voice(c.he); gain(true); setSaid(c) }}>Скажу это</button>
                  </li>
                ))}
              </ul>}
        </section>
      </div>
    </PlayFrame>
  )
}
