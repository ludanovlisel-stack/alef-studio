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

// A link styled as a button: the className passed in must win over the base classes (it used to keep both,
// so "hidden sm:inline-flex" still showed the home header button on phones)
describe("buttonVariants()", () => {
  it("merges the passed className over the base", async () => {
    const { buttonVariants } = await import("@/components/ui/button")
    const c = buttonVariants({ className: "hidden sm:inline-flex" }).split(" ")
    expect(c).toContain("hidden")
    expect(c).not.toContain("inline-flex")
    const x = buttonVariants({ size: "xl", className: "px-6" }).split(" ")
    expect(x).toContain("px-6")
    expect(x).not.toContain("px-9")
  })
})
