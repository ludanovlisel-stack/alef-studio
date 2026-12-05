"use client"

import { FoxCompanion } from "@/components/brand/FoxCompanion"
import { Lantern } from "@/components/brand/Illustrations"
import { useMediaQuery } from "@/components/shell/prefs"
import { Fireflies, OliveSprig } from "@/components/home/Ornaments"

/**
 * The studio's fox, the keeper of the books, at the foot of the glowing arch: large beside the text on wide
 * screens, a little smaller under it on phones. Warm light pools around it; a lantern and an olive sprig keep it company.
 */
export function HeroFox() {
  const wide = useMediaQuery("(min-width: 1024px)", true)
  return (
    <div className="relative flex items-end justify-end">
      {/* The warm halo the fox sits in */}
      <span aria-hidden="true" className="lx-anim pointer-events-none absolute -inset-x-[18%] -top-[55%] bottom-[-12%] rounded-full bg-[radial-gradient(closest-side,rgba(255,214,150,0.42),rgba(229,195,138,0.16)_50%,transparent_75%)] motion-safe:[animation:lx-breathe-light_6s_ease-in-out_infinite]" />
      <Fireflies className="-top-[40%]" count={wide ? 9 : 6} />
      {wide && <OliveSprig flip className="absolute -start-[8%] bottom-[2%] z-20 h-[70px] w-[150px] rotate-[8deg]" />}
      <FoxCompanion width={wide ? 540 : 290} className="relative z-10" label="Лиса — хранительница книг" />
      {wide && <Lantern className="relative z-10 -ms-8 mb-4 h-[132px] w-[82px] shrink-0" />}
    </div>
  )
}
