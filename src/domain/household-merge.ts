// Слияние общего списка покупок семьи: отметки «куплено» сливаются по времени, остальное — по версии.
import type { MenuPlan } from "./types";

export interface SharedShopping {
  overrides: Record<string, unknown>;
  checked: Record<string, boolean>;
  checkedAt?: Record<string, number>;
  leftoverAdded?: Record<string, number>;
  manual: { id: string }[];
}

export interface SharedState {
  plan: MenuPlan | null;
  shopping: SharedShopping;
}

const created = (s: SharedState) => (s.plan ? Date.parse(s.plan.createdAt) || 0 : -1);

/**
 * @param fresh true — клиент опирался на актуальную версию сервера (его правки применяем целиком).
 *              false — параллельные правки: сохраняем серверное меню, а отметки и добавленные позиции сливаем.
 */
export function mergeShared(server: SharedState, incoming: SharedState, fresh: boolean): SharedState {
  if (server.plan?.id !== incoming.plan?.id) {
    // Другое меню: побеждает новее (при актуальной версии — всегда присланное).
    return fresh || created(incoming) > created(server) ? incoming : server;
  }
  const base = fresh ? incoming : server;
  const a = server.shopping;
  const b = incoming.shopping;
  const keys = new Set([...Object.keys(a.checked), ...Object.keys(b.checked), ...Object.keys(a.checkedAt ?? {}), ...Object.keys(b.checkedAt ?? {})]);
  const checked: Record<string, boolean> = {};
  const checkedAt: Record<string, number> = {};
  for (const k of keys) {
    const ta = a.checkedAt?.[k] ?? 0;
    const tb = b.checkedAt?.[k] ?? 0;
    const fromB = tb > ta || (tb === ta && fresh);
    const v = fromB ? !!b.checked[k] : !!a.checked[k];
    if (v) checked[k] = true;
    const t = Math.max(ta, tb);
    if (t) checkedAt[k] = t;
  }
  const manual = fresh ? b.manual : [...a.manual, ...b.manual.filter((m) => !a.manual.some((x) => x.id === m.id))];
  // Остатки, ушедшие в «Что дома», сохраняем только для товаров, которые остаются отмеченными купленными.
  const leftoverAdded: Record<string, number> = {};
  for (const k of Object.keys(checked)) {
    const v = b.leftoverAdded?.[k] ?? a.leftoverAdded?.[k];
    if (v) leftoverAdded[k] = v;
  }
  return { plan: base.plan, shopping: { ...base.shopping, checked, checkedAt, leftoverAdded, manual } };
}
