import { describe, expect, it } from "vitest"
import { clampCount, MAX_EXERCISES, MAX_FLASHCARDS } from "@/lib/exercise-gen"

describe("число упражнений и карточек ограничено на сервере", () => {
  it("большие, отрицательные и нечисловые значения", () => {
    expect(clampCount(1000, 1, MAX_EXERCISES, 8)).toBe(15)
    expect(clampCount(-5, 1, MAX_EXERCISES, 8)).toBe(1)
    expect(clampCount("abc", 1, MAX_EXERCISES, 8)).toBe(8)
    expect(clampCount(undefined, 1, MAX_EXERCISES, 8)).toBe(8)
    expect(clampCount(Infinity, 1, MAX_EXERCISES, 8)).toBe(8)
    expect(clampCount(7.9, 1, MAX_EXERCISES, 8)).toBe(7)
    expect(clampCount(500, 1, MAX_FLASHCARDS, 15)).toBe(25)
  })
})
