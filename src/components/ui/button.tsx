import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-[transform,background-color,color,border-color,opacity] duration-150 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer select-none",
  {
    variants: {
      variant: {
        default: "btn-primary bg-primary text-primary-foreground hover:bg-primary/90 sm:hover:-translate-y-0.5",
        secondary: "bg-muted text-foreground hover:bg-border",
        outline: "border-solid [border-width:calc(var(--bw)*2)] border-primary/40 bg-card text-brand hover:border-primary hover:bg-primary-soft sm:hover:-translate-y-0.5",
        ghost: "hover:bg-muted",
        soft: "bg-primary-soft text-brand hover:bg-primary-soft/70",
        danger: "bg-danger-soft text-danger hover:bg-danger-soft/70",
        link: "text-brand underline-offset-4 hover:underline px-0 h-auto",
      },
      size: {
        default: "h-10 px-4",
        sm: "h-9 px-3 text-xs rounded-lg sm:h-8",
        lg: "h-12 px-6 text-base",
        icon: "size-10",
        "icon-sm": "size-9 rounded-lg sm:size-8",
      },
    },
    compoundVariants: [{ variant: "default", size: "lg", className: "btn-shine" }],
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, ...props }, ref) => {
  const Comp = asChild ? Slot : "button";
  return <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
});
Button.displayName = "Button";
