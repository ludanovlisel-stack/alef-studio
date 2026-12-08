import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/* Design system buttons (design-system/MASTER.md): sand for the main action, glass for the second,
   quiet text for the third. The focus ring is the global :focus-visible outline. */
const buttonCva = cva(
  "ds-press inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-small font-semibold disabled:pointer-events-none disabled:opacity-50 aria-busy:cursor-progress [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "lx-btn-sand",
        outline: "lx-btn-ghost",
        secondary: "border border-lx-glow/28 bg-lx-glow/14 text-ink hover:bg-lx-glow/22",
        ghost: "text-ink-2 hover:bg-lx-cream/8 hover:text-ink",
        link: "text-link underline-offset-4 hover:underline",
        destructive: "border border-danger/45 bg-danger/12 text-danger hover:bg-danger/20",
        success: "border border-success/40 bg-success/14 text-success hover:bg-success/22",
        warning: "border border-warning/45 bg-warning/14 text-warning hover:bg-warning/22",
      },
      size: {
        default: "h-11 px-5",
        sm: "h-9 px-4",
        lg: "h-12 px-7 text-body",
        xl: "h-14 px-9 text-body",
        icon: "h-11 w-11",
        "icon-sm": "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

/** The button classes, merged: a className passed here wins over the base (hidden over inline-flex, px-6 over px-9),
 *  so links styled as buttons (`<Link className={buttonVariants(...)}>`) behave like <Button> */
const buttonVariants = (props?: Parameters<typeof buttonCva>[0]) => cn(buttonCva(props));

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
        aria-busy={loading || undefined}
        data-paw={paw ? "" : undefined}
        {...props}
      >
        {loading ? (
          <>
            <svg className="animate-spin -ms-1 h-4 w-4" fill="none" viewBox="0 0 24 24" aria-hidden="true">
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
