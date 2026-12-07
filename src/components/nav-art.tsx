import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Собственные двухцветные иллюстрации разделов: контур — цвет текста, заливка — мягкий оттенок акцента.
 * Цвета берутся из CSS-переменных, поэтому следуют выбранному в «Оформлении» цвету и тёмной теме.
 */
export type NavArtName = "home" | "menu" | "list" | "fridge" | "planner" | "recipes" | "cook" | "leftovers" | "buy" | "stores";

const SOFT = "fill-[color-mix(in_srgb,var(--primary)_22%,var(--card))]";
const SOLID = "fill-[color-mix(in_srgb,var(--primary)_55%,var(--card))]";

function Shapes({ name }: { name: NavArtName }) {
  switch (name) {
    case "home":
      // Домик
      return (
        <>
          <path d="M5 23 24 7l19 16" />
          <path d="M10 20v21h28V20" className={SOFT} />
          <rect x="20" y="28" width="9" height="13" rx="2" className={SOLID} />
          <circle cx="33" cy="26" r="2" className="fill-card" />
        </>
      );
    case "menu":
      // Карточка меню с листиком
      return (
        <>
          <rect x="9" y="5" width="30" height="38" rx="5" className={SOFT} />
          <path d="M16 14h16M16 21h16M16 28h9" />
          <path d="M29 36c0-4 3-6 7-6 0 4-3 6-7 6Z" className={SOLID} />
        </>
      );
    case "list":
      // Список с галочками
      return (
        <>
          <rect x="10" y="8" width="28" height="35" rx="5" className={SOFT} />
          <rect x="18" y="4" width="12" height="7" rx="2" className="fill-card" />
          <path d="M16 21l3 3 5-6M16 33l3 3 5-6M29 22h5M29 34h5" />
        </>
      );
    case "fridge":
      // Холодильник
      return (
        <>
          <rect x="13" y="4" width="22" height="39" rx="5" className={SOFT} />
          <path d="M13 19h22" />
          <path d="M18 10v5M18 24v8" strokeWidth="3.5" />
          <path d="M17 43v2M31 43v2" />
        </>
      );
    case "planner":
      // Календарь с тарелкой
      return (
        <>
          <rect x="4" y="7" width="40" height="36" rx="7" className={SOFT} />
          <path d="M4 18h40" />
          <path d="M14 3v8M34 3v8" />
          <circle cx="24" cy="31" r="8" className="fill-card" />
          <circle cx="24" cy="31" r="4" className={SOLID} />
        </>
      );
    case "recipes":
      // Открытая книга с листиком
      return (
        <>
          <path d="M24 12c-4-3-10-4-18-3v28c8-1 14 0 18 3 4-3 10-4 18-3V9c-8-1-14 0-18 3Z" className={SOFT} />
          <path d="M24 12v28" />
          <path d="M11 17h8M11 23h8M29 17h8" />
          <path d="M31 31c0-5 4-8 8-8 0 5-3 8-8 8Z" className={SOLID} />
        </>
      );
    case "cook":
      // Сковорода с паром
      return (
        <>
          <path d="M16 6c-2 3 2 4 0 7M24 4c-2 3 2 4 0 7M32 6c-2 3 2 4 0 7" />
          <path d="M6 22h30v6c0 7-6 12-15 12S6 35 6 28v-6Z" className={SOFT} />
          <path d="M36 25h9" strokeWidth="3.5" />
          <circle cx="16" cy="29" r="3.5" className="fill-card" />
          <circle cx="16" cy="29" r="1.5" className={SOLID} />
        </>
      );
    case "leftovers":
      // Кастрюля с крышкой
      return (
        <>
          <path d="M7 22h34v12c0 5-4 8-9 8H16c-5 0-9-3-9-8V22Z" className={SOFT} />
          <path d="M5 22h38" />
          <path d="M20 17c0-3 2-4 4-4s4 1 4 4" />
          <path d="M7 28H3M41 28h4" />
          <path d="M18 31h12" className="opacity-60" />
        </>
      );
    case "buy":
      // Корзина с продуктами
      return (
        <>
          <path d="M14 20 19 8M34 20 29 8" />
          <circle cx="19" cy="17" r="4.5" className={SOLID} />
          <path d="M5 20h38l-4 20c-.4 2-2 3-4 3H13c-2 0-3.6-1-4-3L5 20Z" className={SOFT} />
          <path d="M17 27v8M24 27v8M31 27v8" className="opacity-70" />
        </>
      );
    case "stores":
      // Магазин с навесом
      return (
        <>
          <path d="M6 20v21h36V20" className="fill-card" />
          <path d="M3 20 8 8h32l5 12c0 3-2.5 5-5 5s-5-2-5-5c0 3-2.5 5-5 5s-5-2-5-5c0 3-2.5 5-5 5s-5-2-5-5c0 3-2.5 5-5 5s-5-2-5-5Z" className={SOFT} />
          <rect x="19" y="29" width="10" height="12" rx="2" className={SOLID} />
        </>
      );
  }
}

export function NavArt({ name, className }: { name: NavArtName; className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-6 shrink-0", className)}
    >
      <Shapes name={name} />
    </svg>
  );
}
