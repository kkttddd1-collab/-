"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

/**
 * Модальное окно. На смартфоне — выезжающая снизу панель (bottom sheet), на компьютере — окно по центру.
 */
export function DialogContent({
  className,
  children,
  title,
  description,
  wide,
  preview,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & { title: string; description?: string; wide?: boolean; preview?: boolean }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className={cn("dialog-overlay fixed inset-0 z-50", preview ? "bg-black/5" : "bg-black/40 backdrop-blur-[2px]")} />
      <DialogPrimitive.Content
        className={cn(
          "dialog-content fixed z-50 flex w-full flex-col bg-card shadow-xl focus:outline-none",
          "inset-x-0 bottom-[var(--fix-gap,0px)] rounded-t-3xl max-h-[min(92dvh,calc(var(--vvh,100dvh)*0.92))]",
          "sm:inset-auto sm:bottom-auto sm:max-h-[92dvh] sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl",
          wide ? "sm:max-w-2xl" : "sm:max-w-lg",
          // Окно с предпросмотром: ниже и без размытия, чтобы страница позади была видна.
          preview && "max-h-[52dvh] sm:max-h-[80dvh]",
          className,
        )}
        {...props}
      >
        <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-border sm:hidden" aria-hidden />
        <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-2">
          <div>
            <DialogPrimitive.Title className="text-lg font-medium leading-tight">{title}</DialogPrimitive.Title>
            {description ? (
              <DialogPrimitive.Description className="mt-1 text-sm text-muted-foreground">{description}</DialogPrimitive.Description>
            ) : (
              <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
            )}
          </div>
          <DialogPrimitive.Close className="grid size-9 shrink-0 place-items-center rounded-xl hover:bg-muted cursor-pointer" aria-label="Закрыть">
            <X className="size-5" />
          </DialogPrimitive.Close>
        </div>
        <div className="overflow-y-auto px-5 pb-6 pb-safe">{children}</div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
