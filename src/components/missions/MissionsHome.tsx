import Link from "next/link"
import { cn } from "@/lib/utils"

// The islands of the home picture, in turn, one per mission
const ISLES = ["studio", "house", "shop", "cafe", "gazebo", "arches", "library"] as const
const isle = (i: number) => `url(/missions/isle-${ISLES[i % ISLES.length]}.webp)`

export interface MissionsHomeData {
  level: number
  levelName: string
  totalXp: number
  /** 0–100 toward the next level */
  pct: number
  /** XP left to the next level; null on the last one */
  toNext: number | null
  missions: Array<{ id: string; title: string; place: string | null; emoji: string; done: { xp: number; record: number } | null }>
  nextId: string | null
}

/** The 9–12 cabinet: the level in sea glass, badges as islands, the route of missions */
export function MissionsHome({ data, banner }: { data: MissionsHomeData; banner?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14">
      <section className="lx-glass p-5 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-[#f1cf9c]">Уровень {data.level}</p>
            <h1 className="mt-1 font-display text-[40px] leading-none text-lx-text sm:text-[52px]">{data.levelName}</h1>
          </div>
          <p className="text-[24px] font-extrabold text-[#f1cf9c] sm:text-[30px]">{data.totalXp} XP</p>
        </div>
        <div
          className="mt-4 h-3 overflow-hidden rounded-full bg-white/12"
          role="progressbar" aria-valuenow={data.pct} aria-valuemin={0} aria-valuemax={100} aria-label="До следующего уровня"
        >
          <div className="h-full rounded-full bg-[linear-gradient(180deg,#fbe2b8,#ecbf83_55%,#e2ad6c)] shadow-[0_0_12px_rgba(244,186,112,0.6)]" style={{ width: `${Math.max(2, data.pct)}%` }} />
        </div>
        {data.toNext !== null && <p className="mt-2 text-sm text-lx-muted">До следующего уровня — {data.toNext} XP</p>}

        {data.missions.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <p className="me-1 text-sm font-semibold text-lx-muted">Значки</p>
            {data.missions.map((m, i) => (
              <span key={m.id} title={m.title} className="lx-mis-badge" data-off={m.done ? undefined : ""} style={{ backgroundImage: isle(i) }}>
                <span className="lx-mis-emoji" aria-hidden="true">{m.emoji}</span>
                <span className="sr-only">{m.title}: {m.done ? "получен" : "ещё впереди"}</span>
              </span>
            ))}
          </div>
        )}
      </section>

      {banner}

      <h2 className="mt-10 font-display text-[30px] text-lx-text sm:text-[34px]">Маршрут</h2>
      {data.missions.length === 0 ? (
        <p className="mt-4 text-lx-muted">Скоро здесь появятся миссии.</p>
      ) : (
        <ol className="lx-mis-route mt-4">
          {data.missions.map((m, i) => {
            const next = m.id === data.nextId
            const state = m.done ? "done" : next ? "next" : "ahead"
            return (
              <li key={m.id} className="relative">
                <span className="lx-mis-dot" data-state={state} aria-hidden="true" />
                <Link
                  href={`/student/missions/${m.id}`}
                  className={cn("lx-glass ds-press flex items-center gap-4 p-3 pe-5 transition-transform hover:-translate-y-0.5 sm:gap-5", next && "lx-glass-warm")}
                  aria-current={next ? "step" : undefined}
                >
                  <span className="lx-mis-thumb" data-ahead={state === "ahead" ? "" : undefined} style={{ backgroundImage: isle(i) }}>
                    <span className="lx-mis-emoji" aria-hidden="true">{m.emoji}</span>
                  </span>
                  <span className="flex min-w-0 flex-col items-start gap-1">
                    <span className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#f1cf9c]">Миссия {i + 1}{m.place ? ` · ${m.place}` : ""}</span>
                    <span className="text-[17px] font-semibold leading-tight text-lx-text sm:text-[20px]">{m.title}</span>
                    {m.done ? (
                      <span className="text-sm text-[#9fe3c4]">Пройдена · {m.done.xp} XP · рекорд {m.done.record}</span>
                    ) : next ? (
                      <span className="lx-btn-sand mt-1 inline-flex h-11 items-center gap-1.5 rounded-full px-5 text-[15px] font-bold">Вперёд ▶</span>
                    ) : (
                      <span className="text-sm text-lx-muted">Ещё не пройдена</span>
                    )}
                  </span>
                </Link>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
