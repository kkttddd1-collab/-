import { dishCost, type CatalogIndex } from "@/domain/pricing";
import type { MenuPlan, PantryItem } from "@/domain/types";
import { formatQty } from "@/domain/units";
import { MEAL_LABELS, SHOP_CATEGORY_LABELS, SHOP_CATEGORY_ORDER, shopCategoryOf } from "@/lib/labels";
import { computeBasketView } from "@/lib/basket-view";
import type { ShoppingState } from "@/store/app-store";

export interface ShopRow {
  category: string;
  name: string;
  qty: string;
  pack: string;
  store: string;
  price: number;
  bought: boolean;
}
export interface MenuRow {
  day: number;
  meal: string;
  recipeId: string;
  name: string;
  servings: number;
  kcal: number;
  timeMin: number;
  cost: number;
}

/** Данные для экспорта: список покупок и меню — единый источник для Excel и печатной страницы. */
export function buildExportData(index: CatalogIndex, plan: MenuPlan, pantry: PantryItem[], shopping: ShoppingState) {
  const view = computeBasketView(index, plan, pantry, shopping);
  const storeName = (id: string | null) => (id ? index.catalog.stores.find((s) => s.id === id)?.name ?? "" : "");
  const rows: ShopRow[] = [];
  for (const i of view.items) {
    const p = index.products.get(i.productId);
    if (!p || i.toBuy <= 0) continue;
    rows.push({
      category: SHOP_CATEGORY_LABELS[shopCategoryOf(p.category)],
      name: p.name,
      qty: formatQty(i.toBuy, p.unit),
      pack: i.picks.map((k) => (k.loose ? `${formatQty(k.size * k.count, p.unit)} на развес` : `${k.count} × ${k.label}`)).join(" + ") || "—",
      store: storeName(i.storeId) || "нет в магазинах",
      price: i.purchaseCost,
      bought: !!shopping.checked[i.productId],
    });
  }
  for (const m of view.manual)
    rows.push({ category: SHOP_CATEGORY_LABELS[m.category], name: m.name, qty: m.quantity, pack: "—", store: storeName(m.storeId), price: m.price || 0, bought: !!shopping.checked[m.id] });
  const order = (c: string) => SHOP_CATEGORY_ORDER.findIndex((k) => SHOP_CATEGORY_LABELS[k] === c);
  rows.sort((a, b) => order(a.category) - order(b.category) || a.name.localeCompare(b.name, "ru"));

  const menu: MenuRow[] = [];
  for (const d of plan.days)
    for (const e of d.entries) {
      const r = index.recipes.get(e.recipeId);
      if (!r) continue;
      menu.push({
        day: d.index,
        meal: MEAL_LABELS[e.mealType],
        recipeId: r.id,
        name: r.name,
        servings: e.servings,
        kcal: Math.round(r.kcal * e.servings),
        timeMin: r.timeMin,
        cost: dishCost(index, r, e.servings, plan.settings.storeIds, { ...plan.productOverrides, ...e.overrides }),
      });
    }
  return { rows, menu, totals: view.totals };
}
