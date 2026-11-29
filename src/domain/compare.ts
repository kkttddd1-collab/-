import type { Need } from "./aggregate";
import { basketTotals, buildBasket, cheapestStore } from "./basket";
import { round2 } from "./packaging";
import type { CatalogIndex } from "./pricing";

export interface StoreQuote {
  storeId: string;
  /** Стоимость продуктов, которые есть в этом магазине. */
  availableTotal: number;
  /** Продукты, которых в магазине нет. */
  missing: string[];
  /** Полная корзина: недостающее докупается в самом дешёвом из остальных магазинов. */
  fullTotal: number;
}

export interface ProductRow {
  productId: string;
  toBuy: number;
  costs: Record<string, number | null>;
  cheapestStoreId: string | null;
}

export interface Comparison {
  stores: StoreQuote[];
  bestSingleStoreId: string | null;
  /** Стоимость при разделении покупок между магазинами. */
  splitTotal: number;
  splitByStore: Record<string, number>;
  /** Экономия разделения относительно лучшего одного магазина. */
  splitSavings: number;
  rows: ProductRow[];
}

export function compareStores(index: CatalogIndex, needs: Need[], storeIds: string[]): Comparison {
  const buy = needs.filter((n) => n.toBuy > 0);
  const rows: ProductRow[] = buy.map((n) => {
    const costs: Record<string, number | null> = {};
    for (const s of storeIds) costs[s] = index.quote(n.productId, n.toBuy, s)?.cost ?? null;
    return { productId: n.productId, toBuy: n.toBuy, costs, cheapestStoreId: cheapestStore(index, n, storeIds) };
  });

  const stores: StoreQuote[] = storeIds.map((s) => {
    let availableTotal = 0;
    let fullTotal = 0;
    const missing: string[] = [];
    for (const r of rows) {
      const c = r.costs[s];
      if (c !== null) {
        availableTotal += c;
        fullTotal += c;
      } else {
        missing.push(r.productId);
        const alts = storeIds.filter((x) => x !== s).map((x) => r.costs[x]).filter((v): v is number => v !== null);
        if (alts.length) fullTotal += Math.min(...alts);
      }
    }
    return { storeId: s, availableTotal: round2(availableTotal), missing, fullTotal: round2(fullTotal) };
  });

  const complete = stores.filter((q) => q.missing.length === 0);
  const pool = complete.length ? complete : stores;
  const best = pool.reduce<StoreQuote | null>((b, q) => (!b || q.fullTotal < b.fullTotal ? q : b), null);

  const split = basketTotals(buildBasket(index, buy, { storeIds, strategy: "split" }));

  return {
    stores,
    bestSingleStoreId: best?.storeId ?? null,
    splitTotal: split.purchaseCost,
    splitByStore: split.byStore,
    splitSavings: best ? round2(Math.max(0, best.fullTotal - split.purchaseCost)) : 0,
    rows,
  };
}
