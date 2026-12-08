import { describe, expect, it } from "vitest"
import { cn } from "@/lib/utils"

// cn() must treat the design-system size names as font sizes: before, text-title next to a colour was dropped as a "colour conflict"
describe("cn() and design-system tokens", () => {
  it("keeps a token font size together with a text colour", () => {
    expect(cn("text-title text-lx-cream")).toBe("text-title text-lx-cream")
    expect(cn("text-small", "text-ink-2")).toBe("text-small text-ink-2")
  })
  it("lets a later font size override an earlier one", () => {
    expect(cn("text-body", "text-h3")).toBe("text-h3")
    expect(cn("text-[15px]", "text-body")).toBe("text-body")
  })
  it("treats token radii as radii", () => {
    expect(cn("rounded-2xl", "rounded-card")).toBe("rounded-card")
    expect(cn("rounded-panel p-4")).toBe("rounded-panel p-4")
  })
  it("treats ease-soft as an easing", () => {
    expect(cn("ease-out", "ease-soft")).toBe("ease-soft")
  })
})
