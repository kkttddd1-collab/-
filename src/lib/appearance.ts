import { z } from "zod";

/**
 * Оформление сайта, которое выбирает пользователь: цвет, фон, рамки и тени.
 * Всё сводится к нескольким CSS-переменным (см. globals.css), поэтому смена цвета не требует перерисовки компонентов.
 */
export interface Appearance {
  /** Оттенок акцента, 0–360. */
  h: number;
  /** Фон в цвет акцента (иначе — свой оттенок bh). */
  link: boolean;
  /** Оттенок фона. */
  bh: number;
  /** Насыщенность фона, %. */
  bs: number;
  /** Яркость фона, 0–100 (50 — стандартная). */
  bt: number;
  /** Толщина рамок, px. */
  bw: number;
  /** Доля акцентного цвета в рамках, %. */
  bacc: number;
  /** Сила тени карточек, %. */
  sd: number;
  /** Свечение главной кнопки, %. */
  sb: number;
  /** Толщина кольца вокруг главной кнопки, px. */
  rp: number;
  /** Скругление углов, px. */
  rad: number;
}

/** Стандартный вид «Самобранки»: томатный акцент и кремовый фон, как на значке. Значения повторены в `:root` в globals.css (их сверяет тест). */
export const DEFAULT_APPEARANCE: Appearance = { h: 6, link: false, bh: 40, bs: 42, bt: 50, bw: 1, bacc: 0, sd: 60, sb: 60, rp: 4, rad: 18 };

/** Прежний стандартный вид (свекольный на розоватом фоне), пока сайт не перекрасили под значок. */
export const LEGACY_DEFAULT_APPEARANCE: Appearance = { h: 342, link: true, bh: 342, bs: 38, bt: 50, bw: 1, bacc: 0, sd: 60, sb: 60, rp: 4, rad: 18 };

/** Диапазоны ползунков (минимум, максимум, шаг). */
export const APPEARANCE_RANGES = {
  bs: [0, 60, 1],
  bt: [0, 100, 1],
  bw: [0.5, 3, 0.5],
  bacc: [0, 100, 1],
  sd: [0, 100, 1],
  sb: [0, 100, 1],
  rp: [0, 6, 1],
  rad: [6, 28, 1],
} as const;

const num = (min: number, max: number, def: number) => z.number().min(min).max(max).catch(def);

export const appearanceSchema = z.object({
  h: num(0, 360, DEFAULT_APPEARANCE.h),
  link: z.boolean().catch(DEFAULT_APPEARANCE.link),
  bh: num(0, 360, DEFAULT_APPEARANCE.bh),
  bs: num(0, 60, DEFAULT_APPEARANCE.bs),
  bt: num(0, 100, DEFAULT_APPEARANCE.bt),
  bw: num(0.5, 3, DEFAULT_APPEARANCE.bw),
  bacc: num(0, 100, DEFAULT_APPEARANCE.bacc),
  sd: num(0, 100, DEFAULT_APPEARANCE.sd),
  sb: num(0, 100, DEFAULT_APPEARANCE.sb),
  rp: num(0, 6, DEFAULT_APPEARANCE.rp),
  rad: num(6, 28, DEFAULT_APPEARANCE.rad),
});

/** Безопасно читает сохранённое оформление: лишнее отбрасывает, плохие значения заменяет стандартными. */
export function parseAppearance(raw: unknown): Appearance {
  const p = appearanceSchema.safeParse(raw && typeof raw === "object" ? raw : {});
  return p.success ? p.data : DEFAULT_APPEARANCE;
}

/**
 * Оформление, оставшееся прежним стандартным: человек его не менял, поэтому при перекраске переводим его на новое.
 * Тот, кто выбрал цвет сам (хотя бы «Свекольный» в новой версии), остаётся при своём: у него другие значения фона.
 */
export function isLegacyDefaultAppearance(raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return false;
  const obj = raw as Record<string, unknown>;
  const keys = Object.keys(LEGACY_DEFAULT_APPEARANCE) as (keyof Appearance)[];
  if (!keys.every((k) => k in obj)) return false;
  const a = parseAppearance(raw);
  return keys.every((k) => a[k] === LEGACY_DEFAULT_APPEARANCE[k]);
}

export function isDefaultAppearance(a: Appearance): boolean {
  return (Object.keys(DEFAULT_APPEARANCE) as (keyof Appearance)[]).every((k) => a[k] === DEFAULT_APPEARANCE[k]);
}

/**
 * Яркость акцента: по умолчанию 36%, а для светлых по природе оттенков (жёлтый, зелёный, бирюзовый)
 * уменьшается, пока белый текст на кнопке не станет читаться с запасом (≥ 5,5:1). Этого хватает и для цветного текста на бледной подложке акцента (нужно ≥ 4,5:1).
 */
export function accentLightness(h: number): number {
  let l = 36;
  while (l > 18 && contrastWithWhite(hslToRgb(h, 66, l)) < 5.5) l -= 1;
  return l;
}

/** Значения CSS-переменных для оформления. */
export function appearanceVars(a: Appearance): Record<string, string> {
  const t = a.bt / 100;
  return {
    "--h": String(a.h),
    "--l": `${accentLightness(a.h)}%`,
    "--bh": String(a.link ? a.h : a.bh),
    "--bs": `${a.bs}%`,
    "--bl": `${(91 + 9 * t).toFixed(1)}%`,
    "--bld": `${(3 + 11 * t).toFixed(1)}%`,
    "--bw": `${a.bw}px`,
    "--bacc": `${a.bacc}%`,
    "--sd": String(a.sd / 100),
    "--sb": String(a.sb / 100),
    "--rp": `${a.rp}px`,
    "--r": `${a.rad}px`,
    "--rb": `${Math.round(a.rad * 0.67)}px`,
  };
}

export const APPEARANCE_STORAGE_KEY = "appearance-vars";

/** Применяет оформление к странице и запоминает готовые переменные для мгновенной подстановки при следующей загрузке. */
export function applyAppearance(a: Appearance): void {
  if (typeof document === "undefined") return;
  const style = document.documentElement.style;
  const vars = appearanceVars(a);
  const isDefault = isDefaultAppearance(a);
  for (const k of Object.keys(vars)) {
    if (isDefault) style.removeProperty(k);
    else style.setProperty(k, vars[k]);
  }
  try {
    if (isDefault) localStorage.removeItem(APPEARANCE_STORAGE_KEY);
    else localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(vars));
  } catch {}
}

/** Цвет в форме hsl() → [r, g, b] (0–255). Нужен для проверки контраста. */
export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const S = s / 100;
  const L = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a2 = S * Math.min(L, 1 - L);
  const f = (n: number) => L - a2 * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}

export function contrastWithWhite([r, g, b]: [number, number, number]): number {
  const lin = (c: number) => {
    const x = c / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return 1.05 / (lum + 0.05);
}
