import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Иконки разделов в стиле логотипа: тёплый контур, светлая заливка и яркие детали из цветов значка
 * (томатно-красный навес, зелень, жёлтый, плетёная корзина). Контур и светлая заливка берутся из
 * переменных `--icon-line` и `--icon-soft` (в тёмной теме они меняются), цвета деталей постоянные.
 */
export type NavArtName = "home" | "menu" | "list" | "fridge" | "planner" | "recipes" | "cook" | "leftovers" | "buy" | "stores" | "profile" | "share" | "edit" | "trash" | "refresh" | "add";

const LINE = "var(--icon-line)";
const SOFT = "var(--icon-soft)";
const PAN = "var(--icon-pan)";
const RED = "#d63b2b";
const GREEN = "#5ea23a";
const GREEN_DARK = "#3b7a2a";
const YELLOW = "#f4b83a";
const WICKER = "#e0b06a";
const WICKER_DARK = "#b9823a";

/** Тонкая линия без заливки: строчки текста, пар, галочки. */
function Line({ d, color = LINE, w = 2 }: { d: string; color?: string; w?: number }) {
  return <path d={d} fill="none" stroke={color} strokeWidth={w} />;
}

/** Навес с красно-кремовыми полосами и зубчатым краем, как на значке. */
const AWNING = { x: 3, y: 7, w: 42, h: 13, n: 5 };
const AWNING_SW = AWNING.w / AWNING.n;
const AWNING_D = `M${AWNING.x} ${AWNING.y + AWNING.h}L${AWNING.x + 4} ${AWNING.y}H${AWNING.x + AWNING.w - 4}L${AWNING.x + AWNING.w} ${AWNING.y + AWNING.h}${"a" + AWNING_SW / 2 + " " + AWNING_SW / 2 + " 0 0 1 " + -AWNING_SW + " 0"}`.concat(
  Array.from({ length: AWNING.n - 1 }, () => `a${AWNING_SW / 2} ${AWNING_SW / 2} 0 0 1 ${-AWNING_SW} 0`).join(""),
  "Z",
);

function Awning() {
  const id = React.useId().replace(/:/g, "");
  return (
    <>
      <clipPath id={id}>
        <path d={AWNING_D} />
      </clipPath>
      <path d={AWNING_D} fill={SOFT} />
      <g clipPath={`url(#${id})`}>
        {[0, 2, 4].map((i) => (
          <rect key={i} x={AWNING.x + i * AWNING_SW} y={AWNING.y - 2} width={AWNING_SW} height={AWNING.h + AWNING_SW / 2 + 4} fill={RED} stroke="none" />
        ))}
      </g>
      <path d={AWNING_D} fill="none" />
    </>
  );
}

function Shapes({ name }: { name: NavArtName }) {
  switch (name) {
    case "home":
      // Дом с красной крышей
      return (
        <>
          <rect x="9" y="22" width="30" height="20" rx="2" fill={SOFT} />
          <rect x="31" y="9" width="5" height="10" rx="1.2" fill={RED} />
          <path d="M3 25 24 7l21 18Z" fill={RED} />
          <rect x="20" y="30" width="9" height="12" rx="2" fill={WICKER} />
          <circle cx="26.6" cy="36.5" r="1" fill={LINE} />
          <rect x="12" y="28" width="5" height="5" rx="1.2" fill={SOFT} />
          <rect x="32" y="28" width="5" height="5" rx="1.2" fill={SOFT} />
        </>
      );
    case "menu":
      // Карточка меню с красной шапкой и листиком
      return (
        <>
          <rect x="8" y="5" width="28" height="38" rx="5" fill={SOFT} />
          <path d="M8 10a5 5 0 0 1 5-5h18a5 5 0 0 1 5 5v5H8Z" fill={RED} />
          <Line d="M14 23h16M14 30h16M14 37h8" />
          <path d="M28 43c0-6 3-10 10-11 0 6-3 10-10 11Z" fill={GREEN} />
          <Line d="M29.5 41c2.5-2.5 4.5-5 6-7" color={GREEN_DARK} w={1.6} />
        </>
      );
    case "list":
      // Список с галочками на дощечке с зажимом
      return (
        <>
          <rect x="9" y="7" width="30" height="36" rx="5" fill={SOFT} />
          <rect x="17" y="3" width="14" height="8" rx="3" fill={WICKER} />
          <Line d="M15 22l3 3 5-6" color={GREEN} w={3} />
          <Line d="M28 22h6" />
          <Line d="M15 33l3 3 5-6" color={RED} w={3} />
          <Line d="M28 34h6" />
        </>
      );
    case "fridge":
      // Холодильник с красными ручками
      return (
        <>
          <Line d="M17 43v3M31 43v3" />
          <rect x="12" y="3" width="24" height="40" rx="5" fill={SOFT} />
          <Line d="M12 18h24" />
          <rect x="16" y="8" width="3" height="6" rx="1.5" fill={RED} />
          <rect x="16" y="22" width="3" height="10" rx="1.5" fill={RED} />
          <circle cx="29" cy="11" r="2.4" fill={YELLOW} />
        </>
      );
    case "planner":
      // Календарь с тарелкой
      return (
        <>
          <rect x="5" y="8" width="38" height="35" rx="7" fill={SOFT} />
          <path d="M5 15a7 7 0 0 1 7-7h24a7 7 0 0 1 7 7v3H5Z" fill={RED} />
          <Line d="M15 4v7M33 4v7" />
          <circle cx="24" cy="32" r="8" fill={SOFT} />
          <circle cx="24" cy="32" r="4" fill={YELLOW} />
        </>
      );
    case "recipes":
      // Открытая книга с листиком
      return (
        <>
          <path d="M5 36c8-1 14 0 19 3 5-3 11-4 19-3v4c-8-1-14 0-19 3-5-3-11-4-19-3Z" fill={WICKER} />
          <path d="M24 12c-4-3-10-4-18-3v27c8-1 14 0 18 3 4-3 10-4 18-3V9c-8-1-14 0-18 3Z" fill={SOFT} />
          <Line d="M24 12v27" />
          <Line d="M11 17h8M11 23h8M29 17h8" />
          <path d="M30 33c0-5 4-8 9-8 0 5-3 8-9 8Z" fill={GREEN} />
        </>
      );
    case "cook":
      // Сковорода с овощами и паром
      return (
        <>
          <Line d="M17 6c-2 3 2 4 0 7M25 4c-2 3 2 4 0 7M33 6c-2 3 2 4 0 7" />
          <rect x="34" y="23" width="12" height="5" rx="2.5" fill={WICKER} />
          <circle cx="14" cy="21" r="6" fill={RED} />
          <circle cx="27" cy="21" r="5" fill={GREEN} />
          <path d="M4 22h32v6c0 7-7 12-16 12S4 35 4 28v-6Z" fill={PAN} />
        </>
      );
    case "leftovers":
      // Красная кастрюля с крышкой
      return (
        <>
          <rect x="2" y="25" width="6" height="5" rx="2.5" fill={LINE} />
          <rect x="40" y="25" width="6" height="5" rx="2.5" fill={LINE} />
          <path d="M7 22h34v12c0 5-4 8-9 8H16c-5 0-9-3-9-8V22Z" fill={RED} />
          <path d="M5 22c0-5 8-8 19-8s19 3 19 8Z" fill={SOFT} />
          <circle cx="24" cy="11.5" r="2.8" fill={LINE} />
        </>
      );
    case "buy":
      // Корзина с продуктами
      return (
        <>
          <circle cx="15" cy="15" r="6.5" fill={RED} />
          <circle cx="26" cy="12" r="5.5" fill={YELLOW} />
          <path d="M31 21c-1-7 3-12 10-12 1 7-3 12-10 12Z" fill={GREEN} />
          <path d="M4 22h40l-3.6 18.5c-.4 2-2 3.3-4.1 3.3H11.7c-2.1 0-3.7-1.3-4.1-3.3L4 22Z" fill={WICKER} />
          <Line d="M16 28v10M24 28v10M32 28v10" color={WICKER_DARK} />
          <rect x="2" y="19.5" width="44" height="5" rx="2.5" fill={WICKER} />
        </>
      );
    case "profile":
      // Человек в красном фартуке
      return (
        <>
          <path d="M8 43c0-9 7-14 16-14s16 5 16 14Z" fill={RED} />
          <circle cx="24" cy="17" r="8" fill={SOFT} />
          <Line d="M24 29v6" color={LINE} />
        </>
      );
    case "share":
      // Три кружка-продукта, соединённые линиями
      return (
        <>
          <Line d="M16 22l16-9M16 26l16 9" w={2.4} />
          <circle cx="11" cy="24" r="6.5" fill={RED} />
          <circle cx="37" cy="11" r="6" fill={YELLOW} />
          <circle cx="37" cy="37" r="6" fill={GREEN} />
        </>
      );
    case "edit":
      // Карандаш с красным ластиком
      return (
        <g transform="rotate(45 24 24)">
          <rect x="19" y="3" width="10" height="7" rx="3" fill={RED} />
          <rect x="19" y="10" width="10" height="4" fill={SOFT} />
          <rect x="19" y="14" width="10" height="20" fill={YELLOW} />
          <path d="M19 34h10l-5 10Z" fill={WICKER} />
          <path d="M22.4 40.2 24 44l1.6-3.8Z" fill={LINE} stroke="none" />
        </g>
      );
    case "trash":
      // Плетёная корзина-ведро с красной крышкой
      return (
        <>
          <rect x="19" y="4" width="10" height="6" rx="2.4" fill={RED} />
          <path d="M11 16h26l-2.4 25a3.2 3.2 0 0 1-3.2 2.9H16.6a3.2 3.2 0 0 1-3.2-2.9Z" fill={WICKER} />
          <Line d="M19.5 22v15M24 22v15M28.5 22v15" color={WICKER_DARK} w={2.2} />
          <rect x="6" y="10" width="36" height="7" rx="3.5" fill={RED} />
        </>
      );
    case "refresh":
      // Две круговые стрелки: зелёная и жёлтая
      return (
        <>
          <path d="M10.84 19.21A14 14 0 0 1 37.16 19.21" stroke={LINE} strokeWidth="8" />
          <path d="M37.16 28.79A14 14 0 0 1 10.84 28.79" stroke={LINE} strokeWidth="8" />
          <path d="M10.84 19.21A14 14 0 0 1 37.16 19.21" stroke={GREEN} strokeWidth="4.2" />
          <path d="M37.16 28.79A14 14 0 0 1 10.84 28.79" stroke={YELLOW} strokeWidth="4.2" />
          <path d="M42.3 17.3 39 25l-7-3.9Z" fill={GREEN} />
          <path d="M5.7 30.7 9 23l7 3.9Z" fill={YELLOW} />
        </>
      );
    case "add":
      // Красный плюс
      return <path d="M20 8h8a2 2 0 0 1 2 2v8h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-8h-8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h8v-8a2 2 0 0 1 2-2Z" fill={RED} />;
    case "stores":
      // Прилавок под полосатым навесом
      return (
        <>
          <rect x="7" y="20" width="34" height="22" rx="2" fill={SOFT} />
          <rect x="7" y="33" width="34" height="9" rx="2" fill={WICKER} />
          <circle cx="15" cy="30" r="3.6" fill={RED} />
          <circle cx="24" cy="29" r="3.6" fill={GREEN} />
          <circle cx="33" cy="30" r="3.6" fill={YELLOW} />
          <Awning />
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
      stroke={LINE}
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-6 shrink-0", className)}
    >
      <Shapes name={name} />
    </svg>
  );
}
