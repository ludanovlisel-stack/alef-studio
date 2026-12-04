import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "ds-press inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-lx-deep disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "lx-btn-sand font-semibold",
        destructive: "border border-[rgba(255,194,183,0.45)] bg-[rgba(170,74,62,0.55)] text-[#fff1ec] hover:bg-[rgba(170,74,62,0.75)]",
        outline: "lx-btn-ghost",
        secondary: "border border-[rgba(131,198,190,0.28)] bg-[rgba(131,198,190,0.14)] text-ink hover:bg-[rgba(131,198,190,0.22)]",
        ghost: "text-ink hover:bg-neutral-soft",
        link: "text-lx-sand underline-offset-4 hover:underline",
        success: "border border-[rgba(169,226,184,0.4)] bg-[rgba(63,130,98,0.6)] text-[#f1fff4] hover:bg-[rgba(63,130,98,0.8)]",
        warning: "border border-[rgba(223,189,145,0.45)] bg-[rgba(176,138,94,0.5)] text-lx-text hover:bg-[rgba(176,138,94,0.7)]",
      },
      size: {
        default: "h-10 px-5",
        sm: "h-8 px-3.5 text-xs",
        lg: "h-11 px-7 text-[15px]",
        xl: "h-12 px-9 text-[15px]",
        icon: "h-10 w-10",
        "icon-sm": "h-8 w-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
  /** Leaves the sand paw trail when pressed (for «Начать», «Продолжить», «Далее», «Проверить») */
  paw?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, paw, children, disabled, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || loading}
        data-paw={paw ? "" : undefined}
        {...props}
      >
        {loading ? (
          <>
            <svg className="animate-spin -ml-1 mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            {children}
          </>
        ) : (
          children
        )}
      </Comp>
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
