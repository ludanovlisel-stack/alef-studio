import * as React from "react";
import { CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A labelled form field: visible label above, the control, then a hint or an error under it.
 * Give the control `id={htmlFor}`, `aria-invalid={!!error}` and `aria-describedby={fieldHintId(htmlFor)}`.
 */
export function fieldHintId(htmlFor: string) {
  return `${htmlFor}-hint`;
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  className,
  children,
}: {
  label: React.ReactNode;
  htmlFor: string;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-small font-semibold text-lx-cream">
        {label}
      </label>
      {children}
      {error ? (
        <p id={fieldHintId(htmlFor)} role="alert" className="flex items-start gap-1.5 text-small text-danger">
          <CircleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p id={fieldHintId(htmlFor)} className="text-small text-ink-3">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
