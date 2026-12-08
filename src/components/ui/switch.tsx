"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/** An on/off switch with its label (design-system/MASTER.md). The thumb slides to the end side, so it mirrors in Hebrew. */
export function Switch({
  checked,
  onCheckedChange,
  disabled,
  pending,
  children,
  className,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  /** Saving: the switch dims and ignores clicks */
  pending?: boolean;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-busy={pending || undefined}
      disabled={disabled || pending}
      onClick={() => onCheckedChange(!checked)}
      className={cn("group flex min-h-11 items-center gap-3 text-start disabled:cursor-not-allowed", className)}
    >
      <span
        aria-hidden="true"
        className={cn(
          "relative h-7 w-12 shrink-0 rounded-full border transition-colors duration-240 ease-soft",
          checked ? "border-lx-glow/40 bg-lx-teal" : "border-lx-cream/22 bg-lx-deep/60",
          (disabled || pending) && "opacity-60",
        )}
      >
        <span
          className={cn(
            "absolute top-[3px] h-5 w-5 rounded-full shadow transition-[inset-inline-start,background-color] duration-240 ease-soft",
            checked ? "start-[23px] bg-lx-text" : "start-[3px] bg-ink-2",
          )}
        />
      </span>
      {children !== undefined && <span className="text-small font-medium text-ink">{children}</span>}
    </button>
  );
}
