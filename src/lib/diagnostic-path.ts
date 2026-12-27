// The way through the level test, the same for the teacher's on-screen test and for the student's own one.
// The test may start at any level; the levels below the start count as easy for the person and are not asked.

export type PathStep<L> = { go: L; final?: never } | { final: L; go?: never }

/**
 * Where to go after `current` is finished. A passed level leads up, a failed one leads down to a level that was not
 * checked yet. The final level is the lowest one the person did not pass (that is where the lessons begin),
 * or the highest level when everything is passed.
 */
export function nextStep<L>(order: readonly L[], passed: ReadonlyMap<L, boolean>, current: L): PathStep<L> {
  const i = order.indexOf(current)
  if (passed.get(current)) {
    const up = order[i + 1]
    if (up === undefined) return { final: current }
    if (!passed.has(up)) return { go: up }
    return passed.get(up) ? nextStep(order, passed, up) : { final: up }
  }
  const down = order[i - 1]
  if (down === undefined || passed.get(down)) return { final: current }
  return passed.has(down) ? nextStep(order, passed, down) : { go: down }
}

/** The levels nobody asked because the person began above them */
export function skippedLevels<L>(order: readonly L[], checked: readonly L[]): L[] {
  const top = Math.max(-1, ...checked.map((l) => order.indexOf(l)))
  return order.slice(0, top + 1).filter((l) => !checked.includes(l))
}
