// Живая совместная правка: вместо пересылки всего состояния устройство шлёт РАЗНИЦУ с последним согласованным снимком,
// а сервер накладывает её на актуальное состояние. Чистая логика без React и БД — проверяется тестами.
//
// Правила слияния:
//  — правки разных элементов с двух устройств не мешают друг другу;
//  — один и тот же элемент — побеждает та правка, что пришла позже;
//  — удаление явное (не «надгробие»): удалённое на одном устройстве исчезает и на другом;
//  — меню правится по дням; замена меню целиком побеждает по времени, правки к уже заменённому меню отбрасываются.
import type { BuyItem } from "./pantry-check";
import type { MenuPlan, PantryItem, PlanDay, Recipe, Store, StorePrice } from "./types";

/** Член семьи (как в хранилище приложения). */
export interface LiveFamilyMember {
  id: string;
  name: string;
  isChild: boolean;
  portion: number;
}

/** Список покупок текущего меню. Лишние поля ручных позиций и правок сохраняются как есть. */
export interface LiveShopping {
  overrides: Record<string, unknown>;
  checked: Record<string, boolean>;
  checkedAt?: Record<string, number>;
  leftoverAdded?: Record<string, number>;
  leftoverApplied?: Record<string, number>;
  manual: { id: string }[];
}

/**
 * То, что синхронизируется между устройствами. Поле, которого нет в документе (undefined), не синхронизируется:
 * у участника семьи меню, список покупок и холодильник ведёт семейный список, а личный документ — только остальное.
 */
export interface LiveDoc {
  plan?: MenuPlan | null;
  /** Когда меню в последний раз заменяли (мс). Ведёт сервер; на устройствах не используется. */
  planAt?: number;
  shopping?: LiveShopping;
  pantry?: PantryItem[];
  buyList?: BuyItem[];
  favorites?: string[];
  family?: LiveFamilyMember[];
  customStores?: Store[];
  customPrices?: StorePrice[];
  customRecipes?: Recipe[];
  storeLogos?: Record<string, string>;
  settings?: Record<string, unknown>;
  appearance?: Record<string, unknown>;
}

export interface MapPatch<T = unknown> {
  set?: Record<string, T>;
  del?: string[];
}

export interface PlanEdit {
  meta?: { settings?: unknown; productOverrides?: Record<string, string> | null; warnings?: string[] };
  days?: MapPatch<PlanDay>;
}

export interface ShoppingEdit {
  overrides?: MapPatch;
  checked?: MapPatch<boolean>;
  checkedAt?: MapPatch<number>;
  leftoverAdded?: MapPatch<number>;
  leftoverApplied?: MapPatch<number>;
  manual?: MapPatch<{ id: string }>;
}

/** Меню и список покупок — одно целое: при замене меню список покупок начинается заново. */
export type PlanUnitPatch =
  | { kind: "replace"; ifId: string | null; at: number; plan: MenuPlan | null; shopping: LiveShopping }
  | { kind: "edit"; planId: string; plan?: PlanEdit; shopping?: ShoppingEdit };

export interface Patch {
  plan?: PlanUnitPatch;
  pantry?: MapPatch<PantryItem>;
  buyList?: MapPatch<BuyItem>;
  favorites?: MapPatch<true>;
  family?: MapPatch<LiveFamilyMember>;
  customStores?: MapPatch<Store>;
  customPrices?: MapPatch<StorePrice>;
  customRecipes?: MapPatch<Recipe>;
  storeLogos?: MapPatch<string>;
  settings?: MapPatch;
  appearance?: MapPatch;
}

/** Что случилось с чужой правкой: для уведомления пользователю. */
export type PatchNote = "plan_replaced" | "plan_stale" | "plan_clear_skipped";

const EMPTY_SHOPPING: LiveShopping = { overrides: {}, checked: {}, manual: [] };

/** Разделы-списки с ключом элемента. */
const LISTS = {
  pantry: (x: PantryItem) => x.productId,
  buyList: (x: BuyItem) => x.productId,
  family: (x: LiveFamilyMember) => x.id,
  customStores: (x: Store) => x.id,
  customPrices: (x: StorePrice) => `${x.storeId}|${x.packageId}`,
  customRecipes: (x: Recipe) => x.id,
} as const;
type ListName = keyof typeof LISTS;
const LIST_NAMES = Object.keys(LISTS) as ListName[];
/** Разделы-словари (правятся отдельные поля). */
const MAPS = ["storeLogos", "settings", "appearance"] as const;
const SHOPPING_MAPS = ["overrides", "checked", "checkedAt", "leftoverAdded", "leftoverApplied"] as const;

const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const safe = (k: string) => !UNSAFE_KEYS.has(k);

/** Строка, одинаковая для одинаковых значений независимо от порядка ключей. */
export function stable(v: unknown): string {
  return JSON.stringify(v, (_k, val) =>
    val && typeof val === "object" && !Array.isArray(val)
      ? Object.fromEntries(Object.entries(val as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : val,
  );
}
const same = (a: unknown, b: unknown) => a === b || stable(a) === stable(b);

export const docEquals = (a: LiveDoc, b: LiveDoc) => stable({ ...a, planAt: undefined }) === stable({ ...b, planAt: undefined });

function toMap<T>(list: T[] | undefined, key: (x: T) => string): Record<string, T> {
  const m: Record<string, T> = {};
  for (const x of list ?? []) {
    const k = key(x);
    if (safe(k)) m[k] = x;
  }
  return m;
}

/** Поле со значением undefined при пересылке (JSON) исчезает — значит, для слияния это то же самое, что поля нет. */
const defined = <T>(m: Record<string, T> | undefined): Record<string, T> =>
  m ? (Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined)) as Record<string, T>) : {};

function diffMap<T>(base: Record<string, T> | undefined, cur: Record<string, T> | undefined): MapPatch<T> | undefined {
  const b = defined(base);
  const c = defined(cur);
  const set: Record<string, T> = {};
  const del: string[] = [];
  for (const k of Object.keys(c)) if (safe(k) && !(k in b && same(b[k], c[k]))) set[k] = c[k];
  for (const k of Object.keys(b)) if (safe(k) && !(k in c)) del.push(k);
  if (!Object.keys(set).length && !del.length) return undefined;
  return { ...(Object.keys(set).length ? { set } : {}), ...(del.length ? { del } : {}) };
}

function applyMap<T>(target: Record<string, T> | undefined, p: MapPatch<T> | undefined): Record<string, T> {
  const out: Record<string, T> = { ...(target ?? {}) };
  for (const k of p?.del ?? []) if (safe(k)) delete out[k];
  for (const [k, v] of Object.entries(p?.set ?? {})) if (safe(k)) out[k] = v;
  return out;
}

/** Применяет правку к списку, сохраняя порядок: изменённые остаются на месте, новые — в конец. */
function applyList<T>(list: T[] | undefined, p: MapPatch<T> | undefined, key: (x: T) => string): T[] {
  const del = new Set((p?.del ?? []).filter(safe));
  const set = new Map(Object.entries(p?.set ?? {}).filter(([k]) => safe(k)));
  const seen = new Set<string>();
  const out: T[] = [];
  for (const x of list ?? []) {
    const k = key(x);
    if (del.has(k)) continue;
    seen.add(k);
    out.push(set.has(k) ? (set.get(k) as T) : x);
  }
  for (const [k, v] of set) if (!seen.has(k)) out.push(v);
  return out;
}

const isMapEmpty = (p: MapPatch | undefined) => !p || (!Object.keys(p.set ?? {}).length && !(p.del ?? []).length);

function diffShopping(base: LiveShopping, cur: LiveShopping): ShoppingEdit | undefined {
  const e: ShoppingEdit = {};
  for (const m of SHOPPING_MAPS) {
    const d = diffMap(base[m] as Record<string, unknown> | undefined, cur[m] as Record<string, unknown> | undefined);
    if (d) (e as Record<string, unknown>)[m] = d;
  }
  const man = diffMap(toMap(base.manual, (x) => x.id), toMap(cur.manual, (x) => x.id));
  if (man) e.manual = man;
  return Object.keys(e).length ? e : undefined;
}

function diffPlanMeta(base: MenuPlan, cur: MenuPlan): PlanEdit["meta"] | undefined {
  const meta: NonNullable<PlanEdit["meta"]> = {};
  if (!same(base.settings, cur.settings)) meta.settings = cur.settings;
  if (!same(base.productOverrides ?? null, cur.productOverrides ?? null)) meta.productOverrides = cur.productOverrides ?? null;
  if (!same(base.warnings, cur.warnings)) meta.warnings = cur.warnings;
  return Object.keys(meta).length ? meta : undefined;
}

/** Разница между последним согласованным снимком и текущим состоянием устройства. */
export function diffDoc(base: LiveDoc, cur: LiveDoc, now = Date.now()): Patch {
  const p: Patch = {};
  if (base.plan !== undefined && cur.plan !== undefined) {
    const bp = base.plan;
    const cp = cur.plan;
    const bs = base.shopping ?? EMPTY_SHOPPING;
    const cs = cur.shopping ?? EMPTY_SHOPPING;
    if (bp && cp && bp.id === cp.id) {
      const meta = diffPlanMeta(bp, cp);
      const days = diffMap(toMap(bp.days, (d) => String(d.index)), toMap(cp.days, (d) => String(d.index)));
      const shopping = diffShopping(bs, cs);
      if (meta || days || shopping) p.plan = { kind: "edit", planId: cp.id, ...(meta || days ? { plan: { ...(meta ? { meta } : {}), ...(days ? { days } : {}) } } : {}), ...(shopping ? { shopping } : {}) };
    } else if (bp?.id !== cp?.id) {
      p.plan = { kind: "replace", ifId: bp?.id ?? null, at: now, plan: cp, shopping: cs };
    }
  }
  for (const n of LIST_NAMES) {
    if (base[n] === undefined || cur[n] === undefined) continue;
    const key = LISTS[n] as (x: unknown) => string;
    const d = diffMap(toMap(base[n] as unknown[], key), toMap(cur[n] as unknown[], key));
    if (d) (p as Record<string, unknown>)[n] = d;
  }
  if (base.favorites !== undefined && cur.favorites !== undefined) {
    const d = diffMap(toMap(base.favorites, (x) => x) as Record<string, string>, toMap(cur.favorites, (x) => x) as Record<string, string>);
    if (d) p.favorites = { ...(d.set ? { set: Object.fromEntries(Object.keys(d.set).map((k) => [k, true as const])) } : {}), ...(d.del ? { del: d.del } : {}) };
  }
  for (const m of MAPS) {
    if (base[m] === undefined || cur[m] === undefined) continue;
    const d = diffMap(base[m] as Record<string, unknown>, cur[m] as Record<string, unknown>);
    if (d) (p as Record<string, unknown>)[m] = d;
  }
  return p;
}

export function isEmptyPatch(p: Patch): boolean {
  return Object.keys(p).length === 0;
}

function applyShoppingEdit(s: LiveShopping | undefined, e: ShoppingEdit): LiveShopping {
  const base = s ?? EMPTY_SHOPPING;
  const out: LiveShopping = { ...base };
  for (const m of SHOPPING_MAPS) {
    if (e[m]) (out as unknown as Record<string, unknown>)[m] = applyMap(base[m] as Record<string, unknown> | undefined, e[m] as MapPatch);
  }
  if (e.manual) out.manual = applyList(base.manual, e.manual, (x) => x.id);
  return out;
}

function applyPlanEdit(plan: MenuPlan, e: PlanEdit): MenuPlan {
  let out: MenuPlan = plan;
  if (e.meta) {
    const { settings, productOverrides, warnings } = e.meta;
    out = {
      ...out,
      ...(settings !== undefined ? { settings: settings as MenuPlan["settings"] } : {}),
      ...(warnings !== undefined ? { warnings } : {}),
    };
    if (productOverrides !== undefined) {
      const { productOverrides: _drop, ...rest } = out;
      out = productOverrides === null ? rest : { ...rest, productOverrides };
    }
  }
  if (e.days) {
    const days = applyList(out.days, e.days, (d) => String(d.index)).sort((a, b) => a.index - b.index);
    out = { ...out, days };
  }
  return out;
}

/** Накладывает правку устройства на актуальное состояние. Не меняет исходный документ. */
export function applyPatch(doc: LiveDoc, patch: Patch): { doc: LiveDoc; notes: PatchNote[] } {
  const out: LiveDoc = { ...doc };
  const notes: PatchNote[] = [];
  const pu = patch.plan;
  if (pu) {
    if (pu.kind === "replace") {
      const serverId = doc.plan?.id ?? null;
      if (pu.plan === null) {
        // Убрать меню можно только то, которое устройство и видело: чужое, более новое, не трогаем.
        if (serverId === pu.ifId || serverId === null) {
          out.plan = null;
          out.shopping = { ...EMPTY_SHOPPING, overrides: {}, checked: {}, manual: [] };
          out.planAt = pu.at;
        } else notes.push("plan_clear_skipped");
      } else if (doc.plan && doc.plan.id === pu.plan.id) {
        // То же меню прислали повторно (повтор запроса) — ничего не меняем.
      } else if (!doc.plan || serverId === pu.ifId || pu.at > (doc.planAt ?? 0)) {
        // Меню никто не менял с тех пор, как его видело это устройство, — замена принимается без сверки часов (у устройств они расходятся).
        // Если меню успели заменить на другом устройстве параллельно — побеждает более поздняя замена.
        out.plan = pu.plan;
        out.shopping = pu.shopping;
        out.planAt = pu.at;
      } else notes.push("plan_stale");
    } else if (doc.plan && doc.plan.id === pu.planId) {
      if (pu.plan) out.plan = applyPlanEdit(doc.plan, pu.plan);
      if (pu.shopping) out.shopping = applyShoppingEdit(doc.shopping, pu.shopping);
    } else notes.push("plan_replaced");
  }
  for (const n of LIST_NAMES) {
    const p = patch[n];
    if (p && !isMapEmpty(p as MapPatch)) (out as Record<string, unknown>)[n] = applyList((doc[n] as unknown[]) ?? [], p as MapPatch<unknown>, LISTS[n] as (x: unknown) => string);
  }
  if (patch.favorites && !isMapEmpty(patch.favorites)) {
    const del = new Set(patch.favorites.del ?? []);
    const add = Object.keys(patch.favorites.set ?? {}).filter(safe);
    const cur = (doc.favorites ?? []).filter((f) => !del.has(f));
    out.favorites = [...cur, ...add.filter((f) => !cur.includes(f))];
  }
  for (const m of MAPS) {
    const p = patch[m];
    if (p && !isMapEmpty(p as MapPatch)) (out as Record<string, unknown>)[m] = applyMap(doc[m] as Record<string, unknown> | undefined, p as MapPatch);
  }
  return { doc: out, notes };
}

/** Свои несохранённые правки (`base` → `cur`) поверх свежего состояния сервера. */
export function rebase(server: LiveDoc, base: LiveDoc, cur: LiveDoc, now = Date.now()): LiveDoc {
  return applyPatch(server, diffDoc(base, cur, now)).doc;
}

/**
 * Первая синхронизация на устройстве, где нет снимка «что уже согласовано».
 *  — Данные этого же аккаунта (`sameOwner`, например после очистки снимка): объединяем, ничего не теряя.
 *  — Гость вошёл в существующий аккаунт: данные аккаунта главнее; своё меню остаётся, только если в аккаунте меню нет.
 */
export function mergeFirst(server: LiveDoc, local: LiveDoc, sameOwner: boolean): LiveDoc {
  let out: LiveDoc = { ...server };
  if (server.plan !== undefined && local.plan !== undefined) {
    const sp = server.plan;
    const lp = local.plan;
    const take = !sp && lp ? "local" : sp && lp && sp.id !== lp.id && sameOwner && Date.parse(lp.createdAt) > Date.parse(sp.createdAt) ? "local" : "server";
    if (take === "local") {
      out.plan = lp;
      out.shopping = local.shopping;
    } else if (sameOwner && sp && lp && sp.id === lp.id) {
      // Одно и то же меню: отметки, сделанные только здесь, не теряем.
      out = applyPatch(out, { plan: { kind: "edit", planId: sp.id, shopping: diffShopping(server.shopping ?? EMPTY_SHOPPING, mergeUnionShopping(server.shopping, local.shopping)) } }).doc;
    }
  }
  if (!sameOwner) return out;
  for (const n of LIST_NAMES) {
    if (server[n] === undefined || local[n] === undefined) continue;
    const key = LISTS[n] as (x: unknown) => string;
    const have = new Set((server[n] as unknown[]).map(key));
    const extra = (local[n] as unknown[]).filter((x) => !have.has(key(x)));
    if (extra.length) (out as Record<string, unknown>)[n] = [...(server[n] as unknown[]), ...extra];
  }
  if (server.favorites && local.favorites) out.favorites = [...server.favorites, ...local.favorites.filter((f) => !server.favorites!.includes(f))];
  for (const m of MAPS) {
    if (server[m] === undefined || local[m] === undefined) continue;
    (out as Record<string, unknown>)[m] = { ...(local[m] as object), ...(server[m] as object) };
  }
  return out;
}

function mergeUnionShopping(a: LiveShopping | undefined, b: LiveShopping | undefined): LiveShopping {
  const x = a ?? EMPTY_SHOPPING;
  const y = b ?? EMPTY_SHOPPING;
  const out: LiveShopping = { ...x };
  for (const m of SHOPPING_MAPS) (out as unknown as Record<string, unknown>)[m] = { ...((y[m] as object) ?? {}), ...((x[m] as object) ?? {}) };
  out.checked = { ...y.checked, ...x.checked };
  const have = new Set(x.manual.map((m) => m.id));
  out.manual = [...x.manual, ...y.manual.filter((m) => !have.has(m.id))];
  return out;
}

export function emptyDoc(): LiveDoc {
  return {
    plan: null,
    shopping: { overrides: {}, checked: {}, manual: [] },
    pantry: [],
    buyList: [],
    favorites: [],
    family: [],
    customStores: [],
    customPrices: [],
    customRecipes: [],
    storeLogos: {},
    settings: {},
    appearance: {},
  };
}
