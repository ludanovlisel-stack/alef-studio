import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/* Soft tinted labels (design-system/MASTER.md). A status badge says it in words or an icon, never by colour alone. */
const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-label font-semibold [&_svg]:size-3.5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "border-transparent bg-lx-sand/16 text-lx-sand",
        secondary: "border-transparent bg-lx-cream/10 text-ink-2",
        outline: "border-lx-cream/25 text-ink-2",
        success: "border-transparent bg-success/14 text-success",
        warning: "border-transparent bg-warning/14 text-warning",
        destructive: "border-transparent bg-danger/14 text-danger",
        info: "border-transparent bg-link/14 text-link",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
