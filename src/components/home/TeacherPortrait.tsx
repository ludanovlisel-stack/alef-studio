import Image from "next/image"
import { cn } from "@/lib/utils"
import { OliveSprig } from "@/components/home/Ornaments"

/**
 * The teacher's portrait as a soft, lit accent rather than a staff card.
 *   circle    — a large round portrait in a fine gold rim, with an orbit line like the LexIvrit wordmark
 *   medallion — a tall oval in a double gold frame, like a locket
 * Both sit in a pool of warm light with two olive sprigs. The photo is her own; only its framing changes.
 */
export type PortraitVariant = "circle" | "medallion"

const ALT = "Лисэль — преподаватель иврита и основательница студии LexIvrit"

export function TeacherPortrait({ variant = "circle" }: { variant?: PortraitVariant }) {
  const round = variant === "circle"
  return (
    <figure className="relative mx-auto w-full max-w-[300px] sm:max-w-[400px] lg:max-w-[430px]">
      <div className={cn("relative", round ? "aspect-square" : "aspect-[4/5]")}>
        {/* Warm light behind the portrait */}
        <span aria-hidden="true" className="lx-anim pointer-events-none absolute -inset-[22%] rounded-full bg-[radial-gradient(closest-side,rgba(255,214,150,0.34),rgba(229,195,138,0.12)_55%,transparent_75%)] motion-safe:[animation:lx-breathe-light_7s_ease-in-out_infinite]" />

        {round ? (
          <>
            {/* An outer hairline ring and a tilted orbit with a small star, echoing the wordmark in the hero */}
            <span aria-hidden="true" className="pointer-events-none absolute -inset-[5%] rounded-full border border-[rgba(229,195,138,0.35)]" />
            <svg aria-hidden="true" viewBox="0 0 200 200" className="pointer-events-none absolute -inset-[11%] h-[122%] w-[122%]">
              <defs>
                <linearGradient id="portrait-orbit" x1="0" x2="1">
                  <stop offset="0" stopColor="#f0d29c" stopOpacity="0" />
                  <stop offset="0.55" stopColor="#f0d29c" stopOpacity="0.55" />
                  <stop offset="1" stopColor="#f0d29c" stopOpacity="0.1" />
                </linearGradient>
              </defs>
              <ellipse cx="100" cy="100" rx="97" ry="62" fill="none" stroke="url(#portrait-orbit)" strokeWidth="0.6" transform="rotate(-24 100 100)" />
              <path d="M176 58 l1.6 3.8 3.8 1.6 -3.8 1.6 -1.6 3.8 -1.6 -3.8 -3.8 -1.6 3.8 -1.6 Z" fill="#fff0cf" />
            </svg>
            <div className="relative h-full w-full rounded-full bg-[linear-gradient(150deg,#fbe9c6,#d9b47a_45%,#f3dcae_70%,#b88f55)] p-[3px] shadow-[0_30px_80px_rgba(5,18,14,0.45),0_0_60px_rgba(229,195,138,0.25)]">
              <div className="relative h-full w-full overflow-hidden rounded-full">
                <Image src="/teacher-lisel-round.jpg" alt={ALT} fill sizes="(min-width: 1024px) 430px, (min-width: 640px) 400px, 300px" className="object-cover" />
                {/* A touch of warm light from the lamp side */}
                <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_15%_40%,rgba(255,200,130,0.16),transparent_70%)]" />
              </div>
            </div>
          </>
        ) : (
          <>
            {/* The outer line of the locket */}
            <span aria-hidden="true" className="pointer-events-none absolute -inset-[4%] rounded-[50%] border border-[rgba(229,195,138,0.4)]" />
            {/* A small jewel at the top of the locket */}
            <span aria-hidden="true" className="pointer-events-none absolute -top-[7%] left-1/2 z-10 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full border border-[rgba(229,195,138,0.7)] bg-[#183c34] shadow-[0_0_18px_rgba(229,195,138,0.45)]">
              <span className="h-2 w-2 rotate-45 bg-[#f0d29c]" />
            </span>
            <div className="relative h-full w-full rounded-[50%] bg-[linear-gradient(150deg,#fbe9c6,#d9b47a_45%,#f3dcae_70%,#b88f55)] p-[3px] shadow-[0_30px_80px_rgba(5,18,14,0.45),0_0_60px_rgba(229,195,138,0.25)]">
              <div className="relative h-full w-full overflow-hidden rounded-[50%]">
                <Image src="/teacher-lisel-warm.jpg" alt={ALT} fill sizes="(min-width: 1024px) 430px, (min-width: 640px) 400px, 300px" className="object-cover object-[40%_30%]" />
                <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_15%_40%,rgba(255,200,130,0.16),transparent_70%)]" />
              </div>
            </div>
          </>
        )}

        <OliveSprig className={cn("absolute h-[62px] w-[136px] rotate-[24deg] sm:h-[78px] sm:w-[170px]", round ? "-end-[10%] top-[2%]" : "-end-[16%] top-[8%]")} />
        <OliveSprig flip className={cn("absolute h-[56px] w-[124px] rotate-[-14deg] sm:h-[70px] sm:w-[156px]", round ? "-start-[12%] bottom-[4%]" : "-start-[18%] bottom-[10%]")} />
      </div>
      <figcaption className="mt-8 text-center font-display text-[18px] italic text-[#efe6d2]">Лисэль · можно коротко — Лиса</figcaption>
    </figure>
  )
}
