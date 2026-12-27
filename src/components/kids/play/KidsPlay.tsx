"use client"

import { useCallback } from "react"
import type { KidsPlayLesson } from "@/lib/kids-play"
import { saveKidsProgress } from "@/server/actions/kids"
import { Case } from "./Case"
import { Fishing } from "./Fishing"
import { Hunt } from "./Hunt"
import { Lost } from "./Lost"
import { Paint } from "./Paint"
import { Post } from "./Post"
import { Race } from "./Race"
import { Rocket } from "./Rocket"
import { Salad } from "./Salad"
import { Sand } from "./Sand"
import { PlayContext } from "./shared"
import { Shop } from "./Shop"
import { Story } from "./Story"
import { Tower } from "./Tower"
import { Train } from "./Train"
import { Treasure } from "./Treasure"
import { Twins } from "./Twins"

/** lessonId — a child plays: the end of the game gives three stars; without it nothing is saved */
export function KidsPlay({ play, older = false, audio = {}, backHref, lessonId }: { play: KidsPlayLesson; older?: boolean; audio?: Record<string, string>; backHref: string; lessonId?: string }) {
  const save = useCallback(() => { if (lessonId) void saveKidsProgress(lessonId, 3).catch(() => {}) }, [lessonId])
  return (
    <PlayContext.Provider value={{ older, audio, backHref, onDone: lessonId ? save : undefined }}>
      {play.kind === "story" && <Story play={play} />}
      {play.kind === "case" && <Case play={play} />}
      {play.kind === "shop" && <Shop play={play} />}
      {play.kind === "race" && <Race play={play} />}
      {play.kind === "hunt" && <Hunt play={play} />}
      {play.kind === "salad" && <Salad play={play} />}
      {play.kind === "paint" && <Paint play={play} />}
      {play.kind === "rocket" && <Rocket play={play} />}
      {play.kind === "lost" && <Lost play={play} />}
      {play.kind === "fishing" && <Fishing play={play} />}
      {play.kind === "twins" && <Twins play={play} />}
      {play.kind === "tower" && <Tower play={play} />}
      {play.kind === "post" && <Post play={play} />}
      {play.kind === "treasure" && <Treasure play={play} />}
      {play.kind === "sand" && <Sand play={play} />}
      {play.kind === "train" && <Train play={play} />}
    </PlayContext.Provider>
  )
}
