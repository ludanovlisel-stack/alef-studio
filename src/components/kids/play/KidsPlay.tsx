"use client"

import type { KidsPlayLesson } from "@/lib/kids-play"
import { Case } from "./Case"
import { Race } from "./Race"
import { PlayContext } from "./shared"
import { Shop } from "./Shop"
import { Story } from "./Story"

export function KidsPlay({ play, older = false, audio = {}, backHref }: { play: KidsPlayLesson; older?: boolean; audio?: Record<string, string>; backHref: string }) {
  return (
    <PlayContext.Provider value={{ older, audio, backHref }}>
      {play.kind === "story" && <Story play={play} />}
      {play.kind === "case" && <Case play={play} />}
      {play.kind === "shop" && <Shop play={play} />}
      {play.kind === "race" && <Race play={play} />}
    </PlayContext.Provider>
  )
}
