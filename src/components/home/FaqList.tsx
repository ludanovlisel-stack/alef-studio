"use client"

import { useId, useState } from "react"
import { Plus } from "lucide-react"
import { cn } from "@/lib/utils"

/** Questions that open smoothly one by one; buttons with aria-expanded, so they work from the keyboard */
export function FaqList({ items }: { items: Array<{ q: string; a: string }> }) {
  const [open, setOpen] = useState<number | null>(0)
  const base = useId()
  return (
    <ul className="divide-y divide-[rgba(245,233,213,0.12)] border-y border-[rgba(245,233,213,0.12)]">
      {items.map((item, i) => {
        const on = open === i
        return (
          <li key={item.q}>
            <h3>
              <button
                type="button"
                id={`${base}-q-${i}`}
                aria-expanded={on}
                aria-controls={`${base}-a-${i}`}
                onClick={() => setOpen(on ? null : i)}
                className="flex w-full items-center justify-between gap-6 py-5 text-left text-[17px] leading-snug text-lx-text transition-colors hover:text-[#F5E9D5] sm:text-[18px]"
              >
                <span>{item.q}</span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-[transform,border-color,background-color] duration-300 motion-reduce:transition-none",
                    on ? "rotate-45 border-[#E5C38A] bg-[rgba(229,195,138,0.12)] text-[#E5C38A]" : "border-[rgba(245,233,213,0.22)] text-lx-muted",
                  )}
                >
                  <Plus className="h-4 w-4" />
                </span>
              </button>
            </h3>
            <div
              id={`${base}-a-${i}`}
              role="region"
              aria-labelledby={`${base}-q-${i}`}
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
                on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
              )}
            >
              <div className="overflow-hidden" inert={!on}>
                <p className="max-w-[68ch] pb-6 pe-12 text-[15.5px] leading-relaxed text-lx-muted">{item.a}</p>
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
