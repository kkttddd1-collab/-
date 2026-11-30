import { computeNeeds } from "@/domain/aggregate";
import { basketTotals, buildBasket, type BasketItem, type BasketTotals } from "@/domain/basket";
import { round2 } from "@/domain/packaging";
import type { CatalogIndex } from "@/domain/pricing";
import type { MenuPlan, PantryItem } from "@/domain/types";
import type { ManualItem, ShoppingState } from "@/store/app-store";

export interface BasketView {
  items: BasketItem[];
  manual: ManualItem[];
  totals: BasketTotals & { manualCost: number; grandTotal: number; boughtCost: number; remainingCost: number };
}

/** Корзина с учётом ручных правок списка покупок (количество, магазин, удаление, свои позиции). */
export function computeBasketView(index: CatalogIndex, plan: MenuPlan, pantry: PantryItem[], shopping: ShoppingState): BasketView {
  // Остатки купленного, уже лежащие дома, не считаем запасом для этого же меню — иначе список покупок «съёживался» бы.
  const added = shopping.leftoverApplied ?? {};
  const stock = pantry.map((p) => (added[p.productId] ? { ...p, amount: Math.max(0, p.amount - added[p.productId]) } : p));
  const needs = computeNeeds(plan, index.recipes, stock)
    .filter((n) => !shopping.overrides[n.productId]?.removed)
    .map((n) => {
      const q = shopping.overrides[n.productId]?.qty;
      return q !== undefined ? { ...n, toBuy: Math.max(0, q) } : n;
    });

  const storeOverrides: Record<string, string> = {};
  for (const [pid, o] of Object.entries(shopping.overrides)) if (o.storeId) storeOverrides[pid] = o.storeId;

  const s = plan.settings;
  const items = buildBasket(index, needs, {
    storeIds: s.storeIds.filter((id) => index.catalog.stores.some((st) => st.id === id)),
    priorityStoreId: s.priorityStoreId,
    strategy: s.shoppingStrategy,
    storeOverrides,
  }).sort((a, b) => (index.products.get(a.productId)?.name ?? "").localeCompare(index.products.get(b.productId)?.name ?? "", "ru"));

  const base = basketTotals(items);
  const manualCost = round2(shopping.manual.reduce((sum, m) => sum + (m.price || 0), 0));
  for (const m of shopping.manual) if (m.storeId) base.byStore[m.storeId] = round2((base.byStore[m.storeId] ?? 0) + (m.price || 0));
  const boughtCost = round2(
    items.filter((i) => shopping.checked[i.productId]).reduce((s2, i) => s2 + i.purchaseCost, 0) +
      shopping.manual.filter((m) => shopping.checked[m.id]).reduce((s2, m) => s2 + (m.price || 0), 0),
  );
  const grandTotal = round2(base.purchaseCost + manualCost);
  return {
    items,
    manual: shopping.manual,
    totals: { ...base, manualCost, grandTotal, boughtCost, remainingCost: round2(grandTotal - boughtCost) },
  };
}
