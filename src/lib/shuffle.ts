// Answer options are stored with the right answer first more often than not:
// mix them every time they are shown so the position gives nothing away.

export function shuffle<T>(arr: readonly T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Exercise content with its `options` list (if any) in random order; answers are checked by value */
export function withShuffledOptions<T>(content: T): T {
  const c = content as { options?: unknown } | null
  return c && typeof c === "object" && Array.isArray(c.options) ? ({ ...c, options: shuffle(c.options) } as T) : content
}

/**
 * The same mixed order on the server and in the browser (no hydration mismatch), seeded by the items themselves.
 * With `notOriginal`, never hands back the original order — that would show the answer of an ordering task.
 */
export function stableShuffle<T>(arr: readonly T[], notOriginal = false): T[] {
  let h = 2166136261
  for (const ch of JSON.stringify(arr)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  const rand = () => {
    h = Math.imul(h ^ (h >>> 15), h | 1)
    h ^= h + Math.imul(h ^ (h >>> 7), h | 61)
    return ((h ^ (h >>> 14)) >>> 0) / 4294967296
  }
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  if (notOriginal && a.length > 1 && a.every((x, i) => x === arr[i])) a.push(a.shift() as T)
  return a
}
