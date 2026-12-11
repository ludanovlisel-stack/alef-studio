"use client"

import { useEffect, useState } from "react"
import { FoxCompanion } from "@/components/brand/FoxCompanion"
import { Lantern } from "@/components/brand/Illustrations"
import { useMediaQuery } from "@/components/shell/prefs"
import { Fireflies, OliveSprig } from "@/components/home/Ornaments"
import { LittleEmber } from "@/components/ember/LittleEmber"
import { useEmberSection } from "@/components/ember/EmberSlot"
import { EMBER_BOX_ASPECT, EMBER_DEFAULT_VARIANT, EMBER_VARIANTS, pickEmberVariant, type EmberVariant } from "@/components/ember/config"

/**
 * The studio's fox, the keeper of the books, at the foot of the glowing arch: large beside the text on wide
 * screens, under it on phones. Warm light pools around her; the lantern stands right beside her books.
 */
export function HeroFox() {
  const wide = useMediaQuery("(min-width: 1024px)", true)
  // `?ember=a|b|c` compares compositions; read after mount so the server and the first paint agree
  const [variant, setVariant] = useState<EmberVariant>(EMBER_DEFAULT_VARIANT)
  useEffect(() => { setVariant(pickEmberVariant()) }, []) // eslint-disable-line react-hooks/set-state-in-effect
  const lantern = EMBER_VARIANTS[variant].lantern
  // The teacher can show the drawn fox here instead («Управление Little Ember»); the composition itself stays as approved
  const section = useEmberSection("homepage")
  const width = wide ? 640 : 320
  return (
    // Her books near the foot of the arch: lower on tall screens; on a laptop (about 900px high) level with the facts
    // under the text, and a touch higher on shorter ones, so she and her books are seen whole without scrolling
    <div className="relative flex items-end justify-end lg:translate-y-3 lg:[@media(max-height:899px)]:-translate-y-3 lg:[@media(min-height:1000px)]:translate-y-12">
      {/* The warm halo the fox sits in */}
      <span aria-hidden="true" className="lx-anim pointer-events-none absolute -inset-x-[18%] -top-[40%] bottom-[-12%] rounded-full bg-[radial-gradient(closest-side,rgba(255,214,150,0.38),rgba(229,195,138,0.14)_50%,transparent_75%)] motion-safe:[animation:lx-breathe-light_6s_ease-in-out_infinite]" />
      <Fireflies className="-top-[30%]" count={wide ? 9 : 6} />
      {wide && <OliveSprig flip className="absolute -start-[6%] bottom-[2%] z-20 h-[70px] w-[150px] rotate-[8deg]" />}
      {/* Little Ember, the 3D fox; the 2D fox stays in her place until she is ready, and wherever 3D is off */}
      <LittleEmber
        key={variant}
        variant={variant}
        width={width}
        aspect={wide ? EMBER_BOX_ASPECT.wide : EMBER_BOX_ASPECT.phone}
        phone={!wide}
        force={section?.mode === "2d" ? "2d" : undefined}
        className="relative z-10"
        label="Лисичка Little Ember — хранительница книг"
        fallback={<FoxCompanion width={width} label="Лиса — хранительница книг" />}
      />
      {/* The lantern beside her books: its warm light is also lit inside the 3D scene */}
      {wide && (
        <span className="pointer-events-none absolute z-20" style={{ insetInlineEnd: `${lantern.end}%`, bottom: `${lantern.bottom}%` }}>
          <Lantern className="h-[120px] w-[74px]" />
        </span>
      )}
    </div>
  )
}
