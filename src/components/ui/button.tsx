import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { NavArt, type NavArtName } from "@/components/nav-art";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-[transform,translate,box-shadow,background-color,color,border-color,opacity] duration-150 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer select-none",
  {
    variants: {
      variant: {
        default: "btn-warm bg-primary text-primary-foreground hover:bg-primary/90 sm:hover:-translate-y-0.5",
        secondary: "btn-warm bg-[var(--icon-soft)] text-foreground hover:bg-primary-soft sm:hover:-translate-y-0.5",
        outline: "btn-warm bg-[var(--icon-soft)] text-foreground hover:bg-primary-soft sm:hover:-translate-y-0.5",
        ghost: "hover:bg-muted",
        soft: "bg-primary-soft text-brand hover:bg-primary-soft/70",
        danger: "btn-warm [--btn-line:var(--danger)] bg-danger-soft text-danger hover:bg-danger-soft/70 sm:hover:-translate-y-0.5",
        link: "text-brand underline-offset-4 hover:underline px-0 h-auto",
      },
      size: {
        default: "h-10 px-4",
        sm: "h-9 px-3 text-xs rounded-lg sm:h-8 [--ds:0.67] [--art:24px]",
        lg: "h-12 px-6 text-base",
        icon: "size-10",
        "icon-sm": "size-9 rounded-lg sm:size-8 [--ds:0.67]",
      },
    },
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

/** Значок раздела в кнопке (те же картинки, что в меню). */
export function ButtonArt({ name }: { name: NavArtName }) {
  return (
    <span className="btn-art">
      <NavArt name={name} />
    </span>
  );
}
