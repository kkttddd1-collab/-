// Слияние общего списка покупок семьи: отметки «куплено» сливаются по времени, остальное — по версии.
import type { MenuPlan, PantryItem } from "./types";

export interface SharedShopping {
  overrides: Record<string, unknown>;
  checked: Record<string, boolean>;
  checkedAt?: Record<string, number>;
  leftoverAdded?: Record<string, number>;
  /** Остатки, уже добавленные в общий список «Холодильник» (чтобы не добавить дважды). */
  leftoverApplied?: Record<string, number>;
  manual: { id: string }[];
}

export interface SharedState {
  plan: MenuPlan | null;
  shopping: SharedShopping;
  /** Общий список «Холодильник». Не задан у семей, созданных до появления общего списка продуктов. */
  pantry?: PantryItem[];
  /** Удалённые продукты (productId → когда), чтобы удаление не «воскресало» при слиянии. */
  pantryDeleted?: Record<string, number>;
}

const TOMBSTONE_TTL = 30 * 864e5;

/** Слияние «Холодильник»: у каждого продукта побеждает более поздняя правка; удаление новее правки убирает продукт. */
export function mergePantry(
  a: { pantry?: PantryItem[]; pantryDeleted?: Record<string, number> },
  b: { pantry?: PantryItem[]; pantryDeleted?: Record<string, number> },
  now = Date.now(),
): { pantry: PantryItem[]; pantryDeleted: Record<string, number> } {
  const ma = new Map((a.pantry ?? []).map((p) => [p.productId, p]));
  const mb = new Map((b.pantry ?? []).map((p) => [p.productId, p]));
  const keys = new Set([...ma.keys(), ...mb.keys(), ...Object.keys(a.pantryDeleted ?? {}), ...Object.keys(b.pantryDeleted ?? {})]);
  const pantry: PantryItem[] = [];
  const pantryDeleted: Record<string, number> = {};
  for (const k of keys) {
    const ia = ma.get(k);
    const ib = mb.get(k);
    const best = ia && ib ? ((ib.updatedAt ?? 0) >= (ia.updatedAt ?? 0) ? ib : ia) : (ia ?? ib);
    const tomb = Math.max(a.pantryDeleted?.[k] ?? 0, b.pantryDeleted?.[k] ?? 0);
    if (best && (best.updatedAt ?? 0) >= tomb) pantry.push(best);
    else if (tomb && now - tomb < TOMBSTONE_TTL) pantryDeleted[k] = tomb;
  }
  return { pantry, pantryDeleted };
}

const created = (s: SharedState) => (s.plan ? Date.parse(s.plan.createdAt) || 0 : -1);

/**
 * @param fresh true — клиент опирался на актуальную версию сервера (его правки применяем целиком).
 *              false — параллельные правки: сохраняем серверное меню, а отметки и добавленные позиции сливаем.
 */
function mergeCore(server: SharedState, incoming: SharedState, fresh: boolean): SharedState {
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
  // Остатки, ушедшие в холодильник, сохраняем только для товаров, которые остаются отмеченными купленными.
  const leftoverAdded: Record<string, number> = {};
  for (const k of Object.keys(checked)) {
    const v = b.leftoverAdded?.[k] ?? a.leftoverAdded?.[k];
    if (v) leftoverAdded[k] = v;
  }
  const leftoverApplied: Record<string, number> = {};
  for (const k of Object.keys(leftoverAdded)) {
    const v = b.leftoverApplied?.[k] ?? a.leftoverApplied?.[k];
    if (v) leftoverApplied[k] = v;
  }
  return { plan: base.plan, shopping: { ...base.shopping, checked, checkedAt, leftoverAdded, leftoverApplied, manual } };
}

export function mergeShared(server: SharedState, incoming: SharedState, fresh: boolean): SharedState {
  const core = mergeCore(server, incoming, fresh);
  // «Холодильник»: у семей, созданных раньше, списка на сервере ещё нет — принимаем присланный.
  let pantryPart: Pick<SharedState, "pantry" | "pantryDeleted"> = {};
  if (server.pantry === undefined) pantryPart = { pantry: incoming.pantry, pantryDeleted: incoming.pantryDeleted };
  else if (incoming.pantry === undefined) pantryPart = { pantry: server.pantry, pantryDeleted: server.pantryDeleted };
  else if (fresh) pantryPart = { pantry: incoming.pantry, pantryDeleted: incoming.pantryDeleted };
  else pantryPart = mergePantry(server, incoming);
  return { ...core, ...pantryPart };
}
