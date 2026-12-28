"use client"

import { useCallback, useMemo, useState } from "react"
import type { KidsPlayLesson } from "@/lib/kids-play"
import { XP } from "@/lib/missions"
import { saveKidsProgress } from "@/server/actions/kids"
import { saveMissionProgress } from "@/server/actions/missions"
import { Budget } from "./Budget"
import { Case } from "./Case"
import { Fishing } from "./Fishing"
import { House } from "./House"
import { Hunt } from "./Hunt"
import { Luggage } from "./Luggage"
import { Lost } from "./Lost"
import { Navigator } from "./Navigator"
import { Paint } from "./Paint"
import { Paths } from "./Paths"
import { Post } from "./Post"
import { Quest } from "./Quest"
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

/** lessonId — a child plays: the end of the game gives three stars; without it nothing is saved.
 *  mission — a mission of the 9–12 cabinet: points, saved under this id; "" — the teacher's try */
export function KidsPlay({ play, older = false, audio = {}, backHref, lessonId, mission }: { play: KidsPlayLesson; older?: boolean; audio?: Record<string, string>; backHref: string; lessonId?: string; mission?: string }) {
  const [xp, setXp] = useState(0)
  const points = useMemo(() => (mission === undefined ? undefined : { xp, gain: (clean: boolean) => setXp((x) => x + (clean ? XP.first : XP.retry)), restart: () => setXp(0) }), [mission, xp])
  const save = useCallback(() => {
    if (mission) void saveMissionProgress(mission, xp, 0).catch(() => {})
    else if (lessonId) void saveKidsProgress(lessonId, 3).catch(() => {})
  }, [lessonId, mission, xp])
  return (
    <PlayContext.Provider value={{ older, audio, backHref, onDone: lessonId || mission ? save : undefined, points }}>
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
      {play.kind === "luggage" && <Luggage play={play} />}
      {play.kind === "navigator" && <Navigator play={play} />}
      {play.kind === "budget" && <Budget play={play} />}
      {play.kind === "paths" && <Paths play={play} />}
      {play.kind === "quest" && <Quest play={play} />}
      {play.kind === "house" && <House play={play} />}
    </PlayContext.Provider>
  )
}
