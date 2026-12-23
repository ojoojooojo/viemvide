import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "@radix-ui/react-slot";

import { cn } from "@/lib/utils";

const actionButtonVariants = cva(
  "inline-flex w-full items-center justify-center gap-3 rounded-xl px-6 text-base font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-primary/90",
        accent: "bg-accent text-accent-foreground hover:bg-accent/90",
        secondary: "border-2 border-primary bg-transparent text-primary hover:bg-primary/10",
        danger: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        dangerOutline:
          "border-2 border-destructive bg-transparent text-destructive hover:bg-destructive/10",
        quiet: "text-foreground hover:bg-secondary",
      },
      size: {
        lg: "min-h-[56px] py-3",
        md: "min-h-[52px] py-3",
      },
    },
    defaultVariants: { variant: "primary", size: "lg" },
  },
);

export interface ActionButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof actionButtonVariants> {
  asChild?: boolean;
}

export const ActionButton = React.forwardRef<HTMLButtonElement, ActionButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        className={cn(actionButtonVariants({ variant, size }), className)}
        {...props}
      />
    );
  },
);
ActionButton.displayName = "ActionButton";

export { actionButtonVariants };
