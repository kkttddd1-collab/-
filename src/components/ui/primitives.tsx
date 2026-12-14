"use client";

import * as SwitchPrimitive from "@radix-ui/react-switch";
import { Minus, Plus } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-2xl border bg-card text-card-foreground", className)} {...props} />;
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col gap-1 p-4 sm:p-5 pb-0 sm:pb-0", className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn("text-base font-medium leading-tight", className)} {...props} />;
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-sm text-muted-foreground", className)} {...props} />;
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-4 sm:p-5", className)} {...props} />;
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "flex h-10 w-full rounded-xl border border-input bg-card px-3 text-base sm:text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring focus-visible:border-primary disabled:opacity-50 aria-[invalid=true]:border-danger",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-20 w-full rounded-xl border border-input bg-card px-3 py-2 text-base sm:text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "h-10 w-full rounded-xl border border-input bg-card px-3 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring",
      className,
    )}
    {...props}
  />
));
Select.displayName = "Select";

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("text-sm font-medium", className)} {...props} />;
}

export function FieldError({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-xs text-danger mt-1">
      {children}
    </p>
  );
}

const badgeTones = {
  default: "bg-muted text-muted-foreground",
  primary: "bg-primary-soft text-brand",
  accent: "bg-accent-soft text-warning",
  danger: "bg-danger-soft text-danger",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  outline: "border text-muted-foreground",
};

export function Badge({ className, tone = "default", ...props }: React.HTMLAttributes<HTMLSpanElement> & { tone?: keyof typeof badgeTones }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs whitespace-nowrap [&_svg]:size-3", badgeTones[tone], className)}
      {...props}
    />
  );
}

export function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        "peer relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 before:absolute before:-inset-x-1 before:-inset-y-2.5 before:content-[''] border-transparent transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring data-[state=checked]:bg-primary data-[state=unchecked]:bg-input",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block size-5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0" />
    </SwitchPrimitive.Root>
  );
}

/** Строка с подписью и переключателем. */
export function SwitchRow({
  label,
  hint,
  checked,
  onCheckedChange,
  id,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  id: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <label htmlFor={id} className="cursor-pointer">
        <span className="text-sm font-medium">{label}</span>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

/** Сегментированный переключатель (один из вариантов). */
export function Segmented<T extends string | number | null>({
  options,
  value,
  onChange,
  className,
  ariaLabel,
}: {
  options: { value: T; label: React.ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={cn("flex gap-1 rounded-xl bg-muted p-1 overflow-x-auto overflow-y-hidden scrollbar-none", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex-1 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium sm:py-1.5 transition-colors cursor-pointer",
              active ? "bg-card text-brand ring-1 ring-primary/40" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Кнопка-«чип» для множественного выбора. */
export function Chip({
  selected,
  onClick,
  children,
  tone = "primary",
  className,
  ...rest
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  tone?: "primary" | "danger" | "accent";
  className?: string;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick">) {
  // Выбранный фильтр: главный — томатная заливка, «опасный» и «акцентный» — мягкая заливка со своей рамкой.
  const tones = {
    primary: "bg-primary text-primary-foreground",
    danger: "bg-danger-soft text-danger [--chip-on:var(--danger)]",
    accent: "bg-accent-soft text-warning [--chip-on:var(--accent)]",
  };
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "chip-frame inline-flex items-center gap-1.5 rounded-[10px] px-3 py-2.5 text-sm transition-colors cursor-pointer sm:py-1.5 [&_svg]:size-3.5",
        selected ? tones[tone] : "bg-card text-foreground hover:bg-primary-soft",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/** Числовой степпер −/+ . */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 99,
  step = 1,
  label,
  format,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label: string;
  format?: (v: number) => string;
}) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, Math.round(v * 100) / 100)));
  return (
    <div className="inline-flex items-center rounded-xl border border-input bg-card" role="group" aria-label={label}>
      <button type="button" aria-label={`Уменьшить: ${label}`} className="grid size-10 place-items-center rounded-l-xl hover:bg-muted disabled:opacity-40 cursor-pointer" onClick={() => set(value - step)} disabled={value <= min}>
        <Minus className="size-4" />
      </button>
      <span className="min-w-12 text-center text-sm font-medium tabular" aria-live="polite">
        {format ? format(value) : value}
      </span>
      <button type="button" aria-label={`Увеличить: ${label}`} className="grid size-10 place-items-center rounded-r-xl hover:bg-muted disabled:opacity-40 cursor-pointer" onClick={() => set(value + step)} disabled={value >= max}>
        <Plus className="size-4" />
      </button>
    </div>
  );
}

export function Checkbox({ checked, onChange, label, className }: { checked: boolean; onChange: (v: boolean) => void; label: string; className?: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "check-pop grid size-6 shrink-0 place-items-center rounded-lg border-2 transition-colors cursor-pointer",
        checked ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card hover:border-primary",
        className,
      )}
    >
      {checked && (
        <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={2.5}>
          <path d="M3 8.5l3.2 3L13 4.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-muted", className)} />;
}

export function EmptyState({ icon, title, text, action }: { icon: React.ReactNode; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
      <div className="grid size-12 place-items-center rounded-xl bg-muted text-muted-foreground [&_svg]:size-6">{icon}</div>
      <div>
        <p className="font-display text-lg">{title}</p>
        {text && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{text}</p>}
      </div>
      {action}
    </div>
  );
}
