// Связь «хранилище приложения (Zustand) ↔ документ живой синхронизации». Чистые функции: без сети и без React.
import { INITIAL_SETTINGS } from "@/domain/defaults";
import { stable, type LiveDoc } from "@/domain/live-doc";
import type { MenuPlan, PantryItem, PlannerSettings, Recipe, Store, StorePrice } from "@/domain/types";
import type { BuyItem } from "@/domain/pantry-check";
import { type Appearance, DEFAULT_APPEARANCE, isLegacyDefaultAppearance } from "@/lib/appearance";

/** Ключ в localStorage: последний согласованный с сервером снимок (чтобы правки, сделанные без связи, пережили перезагрузку). */
export const SYNC_BASE_KEY = "smart-cart-sync";

/** Пустой список покупок (совпадает с EMPTY_SHOPPING в хранилище). */
const NO_SHOPPING = { overrides: {}, checked: {}, manual: [] };

/** Те части состояния приложения, которые попадают в документ. */
export interface LiveSlices {
  household: unknown | null;
  settings: PlannerSettings;
  appearance: Appearance;
  plan: MenuPlan | null;
  shopping: unknown;
  pantry: PantryItem[];
  buyList: BuyItem[];
  favorites: string[];
  family: { id: string; name: string; isChild: boolean; portion: number }[];
  customStores: Store[];
  customPrices: StorePrice[];
  customRecipes: Recipe[];
  storeLogos: Record<string, string>;
}

/** Ключи документа, которые ведёт семейный список, пока человек в семье (личный документ их не трогает). */
export const HOUSEHOLD_KEYS = ["plan", "shopping", "pantry"] as const;

/** Документ из текущего состояния устройства. В семье меню, список покупок и холодильник ведёт семья — их в документе нет. */
export function docOfState(s: LiveSlices): LiveDoc {
  const inHousehold = !!s.household;
  return {
    ...(inHousehold ? {} : { plan: s.plan, shopping: s.shopping as LiveDoc["shopping"], pantry: s.pantry.map(({ updatedAt: _t, ...rest }) => rest) as PantryItem[] }),
    buyList: s.buyList,
    favorites: s.favorites,
    family: s.family,
    customStores: s.customStores.map((x) => ({ ...x, custom: true as const })),
    customPrices: s.customPrices.map((p) => ({ ...p, source: "manual" as const })),
    customRecipes: s.customRecipes.map((r) => ({ ...r, custom: true as const })),
    storeLogos: s.storeLogos,
    settings: s.settings as unknown as Record<string, unknown>,
    appearance: s.appearance as unknown as Record<string, unknown>,
  };
}

/** Документ с сервера в том виде, в каком его держит приложение (значения по умолчанию, пустые разделы). */
export function normalizeServerDoc(d: LiveDoc): LiveDoc {
  const out: LiveDoc = { ...d };
  if (d.settings !== undefined) out.settings = { ...INITIAL_SETTINGS, ...d.settings };
  if (d.appearance !== undefined)
    out.appearance = d.appearance && Object.keys(d.appearance).length && !isLegacyDefaultAppearance(d.appearance) ? d.appearance : (DEFAULT_APPEARANCE as unknown as Record<string, unknown>);
  if (d.shopping !== undefined) out.shopping = { ...NO_SHOPPING, ...d.shopping };
  return out;
}

/** Какие части состояния надо заменить, чтобы устройство совпало с `next` (то, что уже совпадает, не трогаем — ссылки сохраняются). */
export function stateChanges(next: LiveDoc, cur: LiveDoc, s: Pick<LiveSlices, "household">): { set: Partial<LiveSlices>; pantry?: PantryItem[]; planChanged: boolean } {
  const set: Record<string, unknown> = {};
  const differs = (k: keyof LiveDoc) => next[k] !== undefined && stable(next[k]) !== stable(cur[k]);
  const inHousehold = !!s.household;
  let pantry: PantryItem[] | undefined;
  let planChanged = false;
  if (!inHousehold) {
    if (next.plan !== undefined && stable(next.plan) !== stable(cur.plan)) {
      set.plan = next.plan ?? null;
      set.shopping = next.shopping ?? NO_SHOPPING;
      planChanged = (next.plan?.id ?? null) !== (cur.plan?.id ?? null);
    } else if (differs("shopping")) set.shopping = next.shopping;
    if (differs("pantry")) pantry = next.pantry;
  }
  for (const k of ["buyList", "favorites", "family", "customStores", "customPrices", "customRecipes", "storeLogos", "settings", "appearance"] as const) {
    if (differs(k)) set[k] = next[k];
  }
  return { set: set as Partial<LiveSlices>, pantry, planChanged };
}

/** Подпись «меню + то, что влияет на историю меню»: помогает не пересохранять в историю меню, пришедшее с другого устройства. */
export function planSignature(plan: MenuPlan | null, shopping: { overrides?: unknown; manual?: unknown } | null | undefined): string {
  return stable([plan, shopping?.overrides ?? {}, shopping?.manual ?? []]);
}
