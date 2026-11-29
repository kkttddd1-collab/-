import type { Need } from "./aggregate";
import { round2, type PackPick } from "./packaging";
import type { CatalogIndex } from "./pricing";
import type { PriceSource } from "./types";

export interface BasketItem {
  productId: string;
  /** Потребность меню (до вычета домашних запасов). */
  need: number;
  fromPantry: number;
  /** Сколько нужно купить. */
  toBuy: number;
  storeId: string | null;
  picks: PackPick[];
  purchasedQty: number;
  /** Фактическая сумма покупки с учётом фасовки. */
  purchaseCost: number;
  /** Стоимость той части, которая пойдёт в блюда. */
  usedCost: number;
  leftover: number;
  priceSource: PriceSource | null;
  usedIn: string[];
  /** Продукта нет ни в одном выбранном магазине. */
  unavailable: boolean;
}

export interface BasketOptions {
  storeIds: string[];
  priorityStoreId?: string;
  strategy: "single" | "split";
  /** Ручной выбор магазина для продукта. */
  storeOverrides?: Record<string, string>;
}

export interface BasketTotals {
  usedCost: number;
  purchaseCost: number;
  leftoverValue: number;
  byStore: Record<string, number>;
  unavailableCount: number;
}

function itemFor(index: CatalogIndex, n: Need, storeId: string | null): BasketItem {
  const base: BasketItem = {
    productId: n.productId,
    need: n.amount,
    fromPantry: n.fromPantry,
    toBuy: n.toBuy,
    storeId,
    picks: [],
    purchasedQty: 0,
    purchaseCost: 0,
    usedCost: 0,
    leftover: 0,
    priceSource: null,
    usedIn: n.usedIn,
    unavailable: storeId === null && n.toBuy > 0,
  };
  if (!storeId || n.toBuy <= 0) return base;
  const plan = index.quote(n.productId, n.toBuy, storeId);
  if (!plan) return { ...base, unavailable: true, storeId: null };
  const usedCost = plan.purchasedQty > 0 ? round2((plan.cost * n.toBuy) / plan.purchasedQty) : 0;
  return {
    ...base,
    picks: plan.picks,
    purchasedQty: plan.purchasedQty,
    purchaseCost: plan.cost,
    usedCost,
    leftover: plan.leftover,
    priceSource: index.priceSource(n.productId, storeId),
  };
}

/** Самый дешёвый магазин для продукта среди заданных. */
export function cheapestStore(index: CatalogIndex, n: Need, storeIds: string[]): string | null {
  let best: { id: string; cost: number } | null = null;
  for (const s of storeIds) {
    const q = index.quote(n.productId, n.toBuy, s);
    if (q && (!best || q.cost < best.cost)) best = { id: s, cost: q.cost };
  }
  return best?.id ?? null;
}

/** Стоимость всей корзины в одном магазине (недостающее — в самом дешёвом из остальных). */
function singleStoreTotal(index: CatalogIndex, needs: Need[], storeId: string, all: string[]): number {
  let total = 0;
  for (const n of needs) {
    if (n.toBuy <= 0) continue;
    const q = index.quote(n.productId, n.toBuy, storeId);
    if (q) total += q.cost;
    else {
      const alt = cheapestStore(index, n, all.filter((s) => s !== storeId));
      const qa = alt ? index.quote(n.productId, n.toBuy, alt) : null;
      // Сильный штраф, если продукта нет нигде: магазин не может собрать корзину.
      total += qa ? qa.cost : 1e6;
    }
  }
  return total;
}

/** Выбирает основной магазин для стратегии «всё в одном месте». */
export function pickPrimaryStore(index: CatalogIndex, needs: Need[], opts: BasketOptions): string | null {
  if (opts.storeIds.length === 0) return null;
  if (opts.priorityStoreId && opts.storeIds.includes(opts.priorityStoreId)) return opts.priorityStoreId;
  let best: { id: string; total: number } | null = null;
  for (const s of opts.storeIds) {
    const t = singleStoreTotal(index, needs, s, opts.storeIds);
    if (!best || t < best.total) best = { id: s, total: t };
  }
  return best?.id ?? null;
}

/** Строит корзину: магазин, упаковки, фактическая стоимость и остатки для каждого продукта. */
export function buildBasket(index: CatalogIndex, needs: Need[], opts: BasketOptions): BasketItem[] {
  const primary = opts.strategy === "single" ? pickPrimaryStore(index, needs, opts) : null;
  return needs.map((n) => {
    const manual = opts.storeOverrides?.[n.productId];
    let storeId: string | null = null;
    if (manual && index.isAvailable(n.productId, manual)) storeId = manual;
    else if (primary && index.isAvailable(n.productId, primary)) storeId = primary;
    else storeId = cheapestStore(index, n, opts.storeIds);
    return itemFor(index, n, storeId);
  });
}

export function basketTotals(items: BasketItem[]): BasketTotals {
  const byStore: Record<string, number> = {};
  let used = 0;
  let purchase = 0;
  let unavailable = 0;
  for (const i of items) {
    used += i.usedCost;
    purchase += i.purchaseCost;
    if (i.unavailable) unavailable++;
    if (i.storeId) byStore[i.storeId] = round2((byStore[i.storeId] ?? 0) + i.purchaseCost);
  }
  return {
    usedCost: round2(used),
    purchaseCost: round2(purchase),
    leftoverValue: round2(purchase - used),
    byStore,
    unavailableCount: unavailable,
  };
}
