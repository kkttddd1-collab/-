/** Согласие на аналитику (Яндекс Метрика) и отправка целей. Без согласия счётчик не загружается вообще. */

export const CONSENT_KEY = "smart-cart-cookie-consent";
export const COOKIE_SETTINGS_EVENT = "smart-cart:cookie-settings";

export type Consent = "all" | "necessary";
export type Goal = "register" | "menu_created";

/** Читает сохранённый выбор; всё незнакомое считается «выбора ещё не было». */
export function parseConsent(raw: string | null | undefined): Consent | null {
  return raw === "all" || raw === "necessary" ? raw : null;
}

/** Номер счётчика — только цифры (защита от подмены через переменную окружения). */
export function parseCounterId(raw: unknown): number | null {
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  const s = String(raw).trim();
  return /^\d{4,12}$/.test(s) ? Number(s) : null;
}

type YmFn = (id: number, method: string, ...args: unknown[]) => void;
declare global {
  interface Window {
    ym?: YmFn;
    __ymId?: number;
  }
}

/** Отправляет цель в Метрику. Если счётчик не включён (нет согласия или номера), ничего не происходит. */
export function reachGoal(goal: Goal): void {
  if (typeof window === "undefined") return;
  try {
    if (window.ym && window.__ymId) window.ym(window.__ymId, "reachGoal", goal);
  } catch {
    /* аналитика не должна ломать сайт */
  }
}

let idPromise: Promise<number | null> | null = null;
/** Номер счётчика с сервера (читается из переменной окружения при каждом запуске, а не при сборке). */
export function fetchCounterId(): Promise<number | null> {
  idPromise ??= fetch("/api/analytics", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => parseCounterId(j?.id))
    .catch(() => null);
  return idPromise;
}
