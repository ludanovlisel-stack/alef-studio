"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import { stableShuffle } from "@/lib/shuffle"
import { RACE_LEN, raceSquare, wordSquare, type RacePlay, type Say } from "@/lib/kids-play"
import { chime } from "../sound"
import { Cover, Finish, Phrase, PlayFrame, sandBtn, Who } from "./shared"

type Task = { kind: "word" | "question" | "action"; emoji: string; say: Say }
const COLS = 6
const LOOK = { start: "🏖️", word: "", question: "💬", action: "🤸", wind: "🌬️", finish: "🏰" }
const DICE = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"]
const throwDice = () => 1 + Math.floor(Math.random() * 6)
const RIVALS = [{ name: "Кораблик", token: "⛵", ring: "#e0673f" }, { name: "Черепаха", token: "🐢", ring: "#2f9d63" }]
const ROAD = { ...LOOK, start: "⛰️", finish: "🏝️" }
const TRAVELLERS = [{ ...RIVALS[0], name: "Рюкзак", token: "🎒" }, { ...RIVALS[1], name: "Чемодан", token: "🧳" }]

/** A race for two on one screen: one speaks, the other listens and says whether it was right */
export function Race({ play }: { play: RacePlay }) {
  const [girls, setGirls] = useState([false, true])
  const [on, setOn] = useState(false)
  const [pos, setPos] = useState([0, 0])
  const [stars, setStars] = useState([0, 0])
  const [turn, setTurn] = useState(0)
  const [dice, setDice] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [task, setTask] = useState<Task | null>(null)
  const [open, setOpen] = useState(false)
  const [drawn, setDrawn] = useState({ question: 0, action: 0 })
  const [learn, setLearn] = useState<Say[]>([])
  const [news, setNews] = useState("")
  const [words] = useState(() => stableShuffle(play.words))
  const [rides, setRides] = useState<Array<string | null>>([null, null])
  const TEAMS = play.road ? TRAVELLERS : RIVALS, look = play.road ? ROAD : LOOK
  const wordAt = (i: number) => words[wordSquare(i) % words.length]
  const winner = pos.findIndex((p) => p >= RACE_LEN - 1)

  function restart() { setOn(false); setPos([0, 0]); setStars([0, 0]); setTurn(0); setDice(null); setTask(null); setBusy(false); setLearn([]); setNews(""); setRides([null, null]) }
  const place = (who: number, at: number) => setPos((p) => p.map((x, i) => (i === who ? at : x)))
  function pass(text = "") { setTurn(1 - turn); setTask(null); setOpen(false); setBusy(false); setNews(text) }

  function roll() {
    if (busy) return
    const n = throwDice()
    setBusy(true); setDice(n); setNews("")
    const target = Math.min(RACE_LEN - 1, pos[turn] + n)
    let at = pos[turn]
    const step = () => {
      if (at < target) { at++; place(turn, at); setTimeout(step, 260) } else land(at)
    }
    setTimeout(step, 450)
  }

  function land(at: number) {
    const kind = raceSquare(at)
    if (kind === "finish") { chime(true); return }
    if (kind === "wind") {
      chime(true)
      setNews("Попутный ветер! Ещё два шага вперёд.")
      setTimeout(() => { place(turn, Math.min(RACE_LEN - 1, at + 2)); if (at + 2 < RACE_LEN - 1) pass("Попутный ветер: два шага вперёд.") }, 900)
      return
    }
    if (kind === "start") return pass()
    // the square shows its word; questions and actions come one after another
    if (kind === "word") { const w = wordAt(at); setTask({ kind, emoji: w.emoji, say: w }); return }
    const n = drawn[kind]
    setDrawn({ ...drawn, [kind]: n + 1 })
    if (kind === "question") {
      const q = play.questions[n % play.questions.length]
      setTask({ kind, emoji: q.emoji, say: girls[turn] && q.heF ? { he: q.heF, translit: q.translitF || q.translit, ru: q.ru } : q })
    } else { const a = play.actions[n % play.actions.length]; setTask({ kind, emoji: a.emoji, say: a }) }
  }

  function judge(ok: boolean) {
    chime(ok)
    if (ok) {
      setStars((s) => s.map((x, i) => (i === turn ? x + 1 : x)))
      const ride = play.road && task?.kind === "word" ? task : null
      if (ride) setRides(rides.map((x, i) => (i === turn ? ride.emoji : x)))
      pass(ride ? `${TEAMS[turn].name} едет дальше на новом транспорте!` : "")
    } else {
      if (task && !learn.some((l) => l.he === task.say.he)) setLearn([...learn, task.say])
      place(turn, Math.max(0, pos[turn] - 1))
      pass("Шаг назад — и повторим это в конце.")
    }
  }

  if (!on) return (
    <PlayFrame scene="race" title={play.title} progress={null}>
      <Cover kind="Игра на двоих" title={play.title} text={"Играйте вдвоём: с учителем, мамой или другом. Один бросает кубик и говорит на иврите, другой слушает и решает, получилось ли." + (play.road ? " Назовёшь транспорт — пересядешь на него!" : "")} art={<span className="flex gap-6 text-[84px] leading-none" aria-hidden="true">{TEAMS.map((t) => <span key={t.name} className="kids-float">{t.token}</span>)}</span>}>
        {TEAMS.map((t, i) => <Who key={t.name} label={t.name} girl={girls[i]} onChange={(g) => setGirls(girls.map((x, j) => (j === i ? g : x)))} />)}
        <button type="button" className={cn(sandBtn, "w-full")} onClick={() => setOn(true)}>Начать гонку</button>
      </Cover>
    </PlayFrame>
  )
  if (winner >= 0) return (
    <PlayFrame scene="race" title={play.title} progress={null}>
      <Finish title={`${TEAMS[winner].token} ${TEAMS[winner].name} ${play.road ? "в Эйлате" : "у замка"}!`} text={`Звёзды: ${TEAMS[0].name} — ${stars[0]}, ${TEAMS[1].name} — ${stars[1]}`} onAgain={restart}>
        {learn.length > 0 && <div className="mt-5 rounded-2xl bg-[#f6e3c3] p-4"><p className="text-[18px] font-semibold">Повторите вместе:</p><ul className="mt-2 grid gap-2 sm:grid-cols-2">{learn.map((l) => <li key={l.he}><Phrase say={l} center translation="shown" /></li>)}</ul></div>}
      </Finish>
    </PlayFrame>
  )

  const me = TEAMS[turn], other = TEAMS[1 - turn]
  return (
    <PlayFrame scene="race" title={play.title} progress={null}>
      <div className="grid flex-1 items-start gap-5 lg:grid-cols-[1.35fr_1fr] lg:items-center">
        <ol className="grid grid-cols-6 gap-1.5 sm:gap-2.5" aria-label="Поле">
          {Array.from({ length: RACE_LEN }, (_, i) => {
            const row = Math.floor(i / COLS), col = row % 2 ? COLS - 1 - (i % COLS) : i % COLS
            const kind = raceSquare(i)
            return (
              <li key={i} style={{ gridRow: row + 1, gridColumn: col + 1 }} data-kind={kind} className="lx-play-square relative flex aspect-square items-center justify-center rounded-2xl text-[24px] sm:text-[34px]">
                {i > 0 && kind !== "finish" && <span aria-hidden="true" className="absolute start-1 top-0.5 text-[12px] font-semibold leading-none text-[#4a3524] sm:start-2 sm:top-1.5 sm:text-[14px]">{i}</span>}
                <span aria-hidden="true">{look[kind] || wordAt(i).emoji}</span>
                {pos.map((p, t) => p === i && (
                  <span key={t} aria-label={TEAMS[t].name} className={cn("absolute flex h-9 w-9 items-center justify-center rounded-full border-[3px] bg-[#ffffff] text-[20px] leading-none shadow-lg sm:h-14 sm:w-14 sm:text-[32px]", pos[0] === pos[1] && (t ? "translate-x-2.5" : "-translate-x-2.5"))} style={{ borderColor: TEAMS[t].ring }}>{rides[t] ?? TEAMS[t].token}</span>
                ))}
              </li>
            )
          })}
        </ol>

        <section className="lx-play-paper rounded-[28px] border-4 p-5 text-center sm:p-7" style={{ borderColor: me.ring }}>
          <p className="flex justify-center gap-6 text-[18px] font-semibold">{TEAMS.map((t, i) => <span key={t.name}><span aria-hidden="true">{t.token} ⭐</span> <span className="sr-only">{t.name}, звёзд: </span>{stars[i]}</span>)}</p>
          {!task && (
            <div aria-live="polite">
              <h2 className="mt-4 font-display text-[28px] leading-tight">Ходит {me.name} {me.token}</h2>
              <p className="mt-1 min-h-7 text-[17px]">{news}</p>
              <p className="mt-2 text-[92px] leading-none" aria-label={dice ? `Выпало ${dice}` : undefined}>{dice ? DICE[dice - 1] : "🎲"}</p>
              <button type="button" className={cn(sandBtn, "mt-5 w-full")} disabled={busy} onClick={roll}>{busy ? "Идём…" : "Бросить кубик"}</button>
            </div>
          )}
          {task && (
            <div className="kids-pop">
              <p className="mt-4 text-[72px] leading-none" aria-hidden="true">{task.emoji}</p>
              <p className="mt-3 text-[19px] font-semibold">{task.kind === "word" ? "Как это на иврите?" : task.kind === "question" ? "Ответь на вопрос" : "Прочитай и покажи"}</p>
              {(task.kind !== "word" || open) && <div className="mt-2"><Phrase key={task.say.he} say={task.say} big center /></div>}
              {task.kind === "word" && !open
                ? <button type="button" className={cn(sandBtn, "mt-5 w-full")} onClick={() => setOpen(true)}>Проверить</button>
                : <>
                    <p className="mt-4 text-[16px]">Решает {other.name} {other.token}</p>
                    <div className="mt-2 grid grid-cols-2 gap-3">
                      <button type="button" className={cn(sandBtn, "px-3")} onClick={() => judge(true)}>Получилось</button>
                      <button type="button" className="ds-press inline-flex min-h-14 items-center justify-center rounded-full border-2 border-[#b98d55] px-3 text-lead font-semibold" onClick={() => judge(false)}>Ещё учим</button>
                    </div>
                  </>}
            </div>
          )}
        </section>
      </div>
    </PlayFrame>
  )
}
