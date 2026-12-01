import * as React from "react";
import { cn } from "@/lib/utils";

/** Карточка-секция формы с иконкой и заголовком. */
export function Card({
  icon,
  title,
  children,
  id,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  children: React.ReactNode;
  id?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} className={cn("scroll-mt-20 rounded-2xl border bg-card p-4 sm:p-5", className)}>
      <div className="mb-4 flex items-center gap-3">
        {icon && <span className="text-muted-foreground [&_svg]:size-5">{icon}</span>}
        <h2 id={id ? `${id}-title` : undefined} className="font-display flex-1 text-lg">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
