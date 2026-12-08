import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * One look for every text field, textarea and select (design-system/MASTER.md):
 * a 16px-rounded glass well, readable placeholder, warm border on hover, danger border when aria-invalid.
 * Touch screens get 16px text so iOS does not zoom the page on focus.
 */
export const fieldClass =
  "w-full min-w-0 rounded-card border border-lx-cream/22 bg-lx-deep/55 px-4 text-small text-ink pointer-coarse:text-body placeholder:text-ink-3 transition-[border-color,background-color] duration-240 ease-soft hover:border-lx-cream/35 focus-visible:border-lx-cream/60 aria-invalid:border-danger disabled:cursor-not-allowed disabled:opacity-50";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, type, ...props }, ref) => (
  <input
    type={type}
    className={cn(fieldClass, "h-11 file:border-0 file:bg-transparent file:text-small file:font-medium file:text-ink", className)}
    ref={ref}
    {...props}
  />
));
Input.displayName = "Input";

const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea className={cn(fieldClass, "min-h-24 py-3 leading-relaxed", className)} ref={ref} {...props} />
  )
);
Textarea.displayName = "Textarea";

/** A native select (keyboard and screen readers work as usual) with the field look and a chevron on the end side */
const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement> & { wrapperClassName?: string }>(
  ({ className, wrapperClassName, children, ...props }, ref) => (
    <span className={cn("relative block", wrapperClassName)}>
      <select className={cn(fieldClass, "h-11 cursor-pointer appearance-none pe-10", className)} ref={ref} {...props}>
        {children}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute end-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
    </span>
  )
);
Select.displayName = "Select";

export { Input, Textarea, Select };
