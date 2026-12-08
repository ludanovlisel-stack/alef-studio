"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Segmented tabs (design-system/MASTER.md): a dark track with the chosen tab raised on a panel.
 * Arrow keys move between tabs, following the reading direction (so they mirror in Hebrew).
 */
export function Tabs<T extends string>({
  options,
  value,
  onChange,
  label,
  size = "default",
  className,
}: {
  options: ReadonlyArray<{ value: T; label: React.ReactNode }>;
  value: T;
  onChange: (value: T) => void;
  /** What the tabs choose between, for screen readers */
  label: string;
  size?: "default" | "sm";
  className?: string;
}) {
  const refs = React.useRef<Array<HTMLButtonElement | null>>([]);

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const current = Math.max(0, options.findIndex((o) => o.value === value));
    let next = current;
    if (e.key === "Home") next = 0;
    else if (e.key === "End") next = options.length - 1;
    else {
      const forward = (e.key === "ArrowRight") !== rtl;
      next = (current + (forward ? 1 : -1) + options.length) % options.length;
    }
    onChange(options[next].value);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn("inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-lx-cream/14 bg-lx-deep/55 p-1 no-scrollbar", className)}
    >
      {options.map((o, i) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn(
              "ds-press shrink-0 rounded-full font-semibold",
              size === "sm" ? "h-8 px-3.5 text-label" : "h-9 px-4 text-small",
              selected ? "bg-lx-panel text-ink shadow-[inset_0_1px_0_rgba(255,245,229,0.08)]" : "text-ink-2 hover:text-ink",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
