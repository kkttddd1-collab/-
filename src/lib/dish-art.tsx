import * as React from "react";
import type { MealType } from "@/domain/types";
import { COLORS, dishColors, dishKind, hash, rngFrom, soupBase, type DishKind, type DishLike } from "./dish-logic";

export { dishColors, dishKind };
export type { DishKind, DishLike };

const BG: Record<MealType, [string, string]> = {
  breakfast: ["#fff1d6", "#ffd9a0"], lunch: ["#e4f3df", "#bfe0b4"], dinner: ["#e3e9f7", "#c3cff0"], snack: ["#fbe3ec", "#f4bfd1"],
};

type P = { c: [string, string][]; r: () => number; kind: DishKind; soup: [string, string] };

function scatter(n: number, cx: number, cy: number, rad: number, r: () => number, draw: (x: number, y: number, i: number, k: number) => React.ReactNode) {
  const out: React.ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * rad;
    out.push(<React.Fragment key={i}>{draw(cx + Math.cos(a) * d, cy + Math.sin(a) * d, i, r())}</React.Fragment>);
  }
  return out;
}

const Plate = ({ r = 56 }: { r?: number }) => (
  <>
    <ellipse cx="102" cy="80" rx={r} ry={r * 0.97} fill="#000" opacity="0.1" />
    <circle cx="100" cy="76" r={r} fill="#fdfcf8" />
    <circle cx="100" cy="76" r={r - 5} fill="#f1eee6" />
    <circle cx="100" cy="76" r={r - 8} fill="#fdfcf8" />
  </>
);

const Bowl = ({ r = 54, rim = "#ffffff", inner = "#e8e2d4" }: { r?: number; rim?: string; inner?: string }) => (
  <>
    <ellipse cx="102" cy="80" rx={r} ry={r * 0.97} fill="#000" opacity="0.12" />
    <circle cx="100" cy="76" r={r} fill={rim} />
    <circle cx="100" cy="76" r={r - 7} fill={inner} />
  </>
);

const Leaf = ({ x, y, rot, fill }: { x: number; y: number; rot: number; fill: string }) => (
  <ellipse cx={x} cy={y} rx="9" ry="4.5" fill={fill} transform={`rotate(${rot} ${x} ${y})`} />
);

function Fork() {
  return (
    <g opacity="0.9">
      <rect x="165" y="30" width="4" height="52" rx="2" fill="#c9ced3" />
      <rect x="161" y="30" width="2.4" height="16" rx="1.2" fill="#c9ced3" />
      <rect x="171.6" y="30" width="2.4" height="16" rx="1.2" fill="#c9ced3" />
    </g>
  );
}

function scene({ c, r, kind, soup }: P): React.ReactNode {
  const [a, b = a, c3 = b, c4 = c3] = c;
  switch (kind) {
    case "soup":
      return (
        <>
          <Bowl rim="#fff" inner={soup[1]} />
          <circle cx="100" cy="76" r="41" fill={soup[0]} />
          <circle cx="100" cy="76" r="41" fill="none" stroke="#fff" strokeOpacity="0.25" strokeWidth="3" />
          {scatter(9, 100, 76, 32, r, (x, y, i) => <circle cx={x} cy={y} r={3 + (i % 3)} fill={[b[0], c3[0], c4[0]][i % 3]} />)}
          {scatter(7, 100, 76, 34, r, (x, y) => <circle cx={x} cy={y} r="1.6" fill="#2f8a34" />)}
          <ellipse cx="128" cy="52" rx="8" ry="4" fill="#fff" opacity="0.5" transform="rotate(-35 128 52)" />
          <g transform="rotate(35 100 76)"><rect x="150" y="68" width="6" height="40" rx="3" fill="#cfd4d9" /><ellipse cx="153" cy="62" rx="9" ry="12" fill="#cfd4d9" /></g>
        </>
      );
    case "bowl":
      return (
        <>
          <Bowl rim="#fff" inner="#efe6d2" />
          <circle cx="100" cy="76" r="41" fill={a[0]} />
          <circle cx="100" cy="76" r="41" fill="none" stroke="#000" strokeOpacity="0.05" strokeWidth="4" />
          {scatter(10, 96, 74, 28, r, (x, y, i, k) => <circle cx={x} cy={y} r={5 + k * 4} fill={[b[0], c3[0], c4[0]][i % 3]} stroke="#fff" strokeOpacity="0.5" strokeWidth="1.2" />)}
          <circle cx="86" cy="62" r="12" fill="#fff" opacity="0.18" />
        </>
      );
    case "salad":
      return (
        <>
          <Bowl rim="#fff" inner="#e8f0dc" />
          <circle cx="100" cy="76" r="41" fill="#6fb552" />
          {scatter(16, 100, 76, 34, r, (x, y, i, k) => <Leaf x={x} y={y} rot={k * 180} fill={["#8fd16a", "#4f9a3a", "#a6dd7e"][i % 3]} />)}
          {scatter(7, 100, 76, 30, r, (x, y, i) => <circle cx={x} cy={y} r="6" fill={[a[0], b[0], c3[0]][i % 3]} stroke="#fff" strokeOpacity="0.45" strokeWidth="1.4" />)}
          {scatter(5, 100, 76, 30, r, (x, y) => <rect x={x - 4} y={y - 4} width="8" height="8" rx="2" fill={c4[0]} transform={`rotate(${r() * 90} ${x} ${y})`} />)}
        </>
      );
    case "eggs":
      return (
        <>
          <Plate />
          {a[0] === "#ffd54a" || b[0] === "#ffd54a" ? (
            <>
              <path d="M62 80c0-22 18-34 40-34s38 14 38 32-16 26-38 26-40-4-40-24z" fill="#fff" />
              <circle cx="98" cy="74" r="14" fill="#ffc21a" /><circle cx="94" cy="70" r="4" fill="#fff" opacity="0.5" />
            </>
          ) : (
            <path d="M58 82c4-24 24-36 46-34 20 2 38 14 36 32-2 16-22 24-44 24S54 98 58 82z" fill="#ffd24a" />
          )}
          {scatter(8, 100, 76, 30, r, (x, y, i) => <circle cx={x} cy={y} r={3 + (i % 2) * 2} fill={[b[0], c3[0], "#4caf50"][i % 3]} />)}
          <Fork />
        </>
      );
    case "pasta":
      return (
        <>
          <Plate />
          <circle cx="100" cy="76" r="40" fill="#f6dc86" />
          {[10, 18, 26, 33].map((rr, i) => <circle key={i} cx="100" cy="76" r={rr} fill="none" stroke="#e5bb4a" strokeWidth="4" strokeDasharray={`${40 - i * 6} ${8 + i * 2}`} />)}
          <circle cx="100" cy="76" r="22" fill={a[0] === "#f3d672" ? b[0] : a[0]} opacity="0.85" />
          {scatter(8, 100, 76, 26, r, (x, y, i) => <circle cx={x} cy={y} r="4" fill={[c3[0], c4[0], "#4caf50"][i % 3]} />)}
          <Fork />
        </>
      );
    case "stack":
      return (
        <>
          <Plate r={58} />
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <ellipse cx={100 + (i - 1) * 3} cy={92 - i * 12} rx="34" ry="13" fill={i % 2 ? a[1] : a[0]} />
              <ellipse cx={100 + (i - 1) * 3} cy={89 - i * 12} rx="34" ry="13" fill={i % 2 ? a[0] : a[1]} opacity="0.95" />
            </g>
          ))}
          <ellipse cx="100" cy="56" rx="30" ry="11" fill={a[0]} />
          {scatter(7, 100, 56, 20, r, (x, y, i) => <circle cx={x} cy={y} r={3 + (i % 2)} fill={[b[0], c3[0], "#fff"][i % 3]} />)}
          <circle cx="132" cy="58" r="6" fill={b[0]} />
        </>
      );
    case "sandwich":
      return (
        <>
          <Plate />
          <rect x="52" y="52" width="96" height="46" rx="14" fill={COLORS.bread[1]} transform="rotate(-6 100 76)" />
          <rect x="54" y="48" width="92" height="42" rx="14" fill={COLORS.bread[0]} transform="rotate(-6 100 76)" />
          <rect x="62" y="58" width="76" height="9" rx="4.5" fill={b[0]} transform="rotate(-6 100 76)" />
          <rect x="60" y="68" width="80" height="8" rx="4" fill={c3[0]} transform="rotate(-6 100 76)" />
          <rect x="64" y="77" width="72" height="8" rx="4" fill={a[0]} transform="rotate(-6 100 76)" />
        </>
      );
    case "bake":
      return (
        <>
          <ellipse cx="102" cy="82" rx="62" ry="40" fill="#000" opacity="0.1" />
          <rect x="38" y="42" width="124" height="68" rx="14" fill="#d8dde2" />
          <rect x="44" y="48" width="112" height="56" rx="10" fill={a[1]} />
          <rect x="48" y="52" width="104" height="48" rx="8" fill={a[0]} />
          {scatter(11, 100, 76, 44, r, (x, y, i) => <circle cx={Math.max(54, Math.min(146, x))} cy={Math.max(56, Math.min(96, y))} r={3 + (i % 3)} fill={[b[0], c3[0], c4[0]][i % 3]} opacity="0.9" />)}
          <path d="M52 62h96M52 76h96M52 90h96" stroke="#000" strokeOpacity="0.07" strokeWidth="2" />
        </>
      );
    case "stew":
      return (
        <>
          <ellipse cx="102" cy="82" rx="58" ry="52" fill="#000" opacity="0.12" />
          <circle cx="100" cy="76" r="54" fill="#4a4f55" />
          <circle cx="100" cy="76" r="47" fill="#2f3338" />
          <circle cx="100" cy="76" r="42" fill={a[1]} />
          {scatter(14, 100, 76, 34, r, (x, y, i, k) => <rect x={x - 6} y={y - 6} width={9 + k * 4} height={9 + k * 3} rx="3" fill={[a[0], b[0], c3[0], c4[0]][i % 4]} transform={`rotate(${k * 360} ${x} ${y})`} />)}
          <rect x="146" y="70" width="40" height="9" rx="4.5" fill="#4a4f55" />
        </>
      );
    case "drink":
      return (
        <>
          <ellipse cx="104" cy="126" rx="34" ry="8" fill="#000" opacity="0.12" />
          <path d="M70 28h60l-8 92c-.5 6-5 9-11 9h-22c-6 0-10.500-3-11-9z" fill="#ffffff" opacity="0.65" />
          <path d="M75 52h50l-6.500 68c-.5 5-4 7-9 7h-19c-5 0-8.500-2-9-7z" fill={a[0]} />
          <path d="M75 52h50l-1 12H76z" fill={b[0]} opacity="0.7" />
          {scatter(5, 100, 92, 16, r, (x, y) => <circle cx={x} cy={y} r="2.4" fill="#fff" opacity="0.5" />)}
          <rect x="108" y="10" width="7" height="70" rx="3.500" fill={c3[0]} transform="rotate(12 108 10)" />
          <circle cx="76" cy="38" r="8" fill={b[0]} /><circle cx="76" cy="38" r="5" fill={a[0]} />
        </>
      );
    case "fruit":
      return (
        <>
          <Plate />
          {scatter(9, 100, 76, 28, r, (x, y, i, k) => (
            <g>
              <circle cx={x} cy={y} r={9 + k * 4} fill={[a, b, c3][i % 3][0]} />
              <circle cx={x - 2} cy={y - 2} r={4 + k * 2} fill={[a, b, c3][i % 3][1]} opacity="0.35" />
            </g>
          ))}
          {scatter(6, 100, 76, 32, r, (x, y) => <ellipse cx={x} cy={y} rx="4" ry="2.800" fill={c4[0]} transform={`rotate(${r() * 180} ${x} ${y})`} />)}
        </>
      );
    default: {
      // основное блюдо: белок + гарнир + овощи
      return (
        <>
          <Plate r={58} />
          <path d="M56 84c-6-18 8-40 30-40 14 0 18 10 14 24-4 14-14 30-30 30-8 0-12-6-14-14z" fill={b[0]} />
          <path d="M104 56c14-8 36-4 40 14 3 14-8 26-24 26-12 0-20-8-22-18-1-9 0-16 6-22z" fill={c3[0]} />
          <ellipse cx="86" cy="76" rx="22" ry="17" fill={a[0]} transform="rotate(-18 86 76)" />
          <ellipse cx="82" cy="72" rx="14" ry="9" fill={a[1]} opacity="0.35" transform="rotate(-18 82 72)" />
          {scatter(6, 122, 76, 15, r, (x, y, i) => <circle cx={x} cy={y} r={3 + (i % 2)} fill={[b[1], c4[0]][i % 2]} opacity="0.85" />)}
          {scatter(5, 100, 100, 18, r, (x, y) => <Leaf x={x} y={y} rot={r() * 180} fill="#4caf50" />)}
          <Fork />
        </>
      );
    }
  }
}

/** Иллюстрация блюда (SVG). Размер задаётся классом контейнера: рисунок заполняет его целиком. */
export function DishArt({ dish, className }: { dish: DishLike; className?: string }) {
  const kind = dishKind(dish);
  const colors = dishColors(dish);
  const meal = dish.mealTypes?.[0] ?? "lunch";
  const [bg1, bg2] = BG[meal];
  const rnd = rngFrom(hash(dish.id));
  const gid = `bg-${hash(dish.id).toString(36)}`;
  return (
    <svg viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" role="img" aria-label={dish.name} className={className}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={bg1} />
          <stop offset="1" stopColor={bg2} />
        </linearGradient>
      </defs>
      <rect width="200" height="150" fill={`url(#${gid})`} />
      <circle cx="176" cy="20" r="34" fill="#fff" opacity="0.28" />
      <circle cx="24" cy="132" r="26" fill="#fff" opacity="0.22" />
      {scene({ c: colors, r: rnd, kind, soup: soupBase(dish) })}
    </svg>
  );
}
