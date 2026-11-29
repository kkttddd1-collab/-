import type { BasketItem } from "./basket";
import { productBlock } from "./filters";
import type { CatalogIndex } from "./pricing";
import type { MenuPlan, PlannerSettings, Product } from "./types";

export interface SubstituteOption {
  product: Product;
  /** Цена за единицу (г/мл/шт.) в выбранных магазинах. */
  unitPrice: number | null;
  /** Специально указанный аналог (а не просто продукт той же категории). */
  recommended: boolean;
}

/** Варианты замены продукта: явные аналоги + продукты той же категории с той же единицей измерения. */
export function substituteOptions(productId: string, s: PlannerSettings, index: CatalogIndex): SubstituteOption[] {
  const product = index.products.get(productId);
  if (!product) return [];
  const explicit = new Set(product.substitutes ?? []);
  const out: SubstituteOption[] = [];
  for (const p of index.products.values()) {
    if (p.id === productId || p.unit !== product.unit) continue;
    const recommended = explicit.has(p.id);
    if (!recommended && p.category !== product.category) continue;
    if (productBlock(p, s)) continue;
    if (!s.storeIds.some((st) => index.isAvailable(p.id, st))) continue;
    out.push({ product: p, unitPrice: index.bestUnitPrice(p.id, s.storeIds), recommended });
  }
  return out.sort((a, b) => Number(b.recommended) - Number(a.recommended) || (a.unitPrice ?? 1e9) - (b.unitPrice ?? 1e9));
}

/** Заменяет продукт во всём меню. Цепочки замен (A→B, B→C) схлопываются в A→C. */
export function applyProductSubstitution(plan: MenuPlan, fromId: string, toId: string): MenuPlan {
  const overrides: Record<string, string> = {};
  for (const [k, v] of Object.entries(plan.productOverrides ?? {})) overrides[k] = v === fromId ? toId : v;
  overrides[fromId] = toId;
  for (const [k, v] of Object.entries(overrides)) if (k === v) delete overrides[k];

  // Замены внутри блюд тоже переводим на новый продукт.
  const days = plan.days.map((d) => ({
    ...d,
    entries: d.entries.map((e) => {
      if (!e.overrides) return e;
      const o: Record<string, string> = {};
      for (const [k, v] of Object.entries(e.overrides)) o[k] = v === fromId ? toId : v;
      return { ...e, overrides: o };
    }),
  }));
  return { ...plan, days, productOverrides: overrides };
}

export function revertProductSubstitution(plan: MenuPlan, originalId: string): MenuPlan {
  const o = { ...(plan.productOverrides ?? {}) };
  delete o[originalId];
  return { ...plan, productOverrides: o };
}

export interface CheaperAnalog {
  productId: string;
  alternativeId: string;
  /** Ориентировочная экономия на нужном количестве. */
  savings: number;
}

/** Предлагает более дешёвые аналоги для позиций корзины (экономия от 10 ₽ и 15%). */
export function cheaperAnalogs(items: BasketItem[], s: PlannerSettings, index: CatalogIndex): CheaperAnalog[] {
  const out: CheaperAnalog[] = [];
  for (const it of items) {
    if (it.toBuy <= 0 || it.purchaseCost <= 0) continue;
    const product = index.products.get(it.productId);
    if (!product?.substitutes?.length) continue;
    let best: CheaperAnalog | null = null;
    for (const opt of substituteOptions(it.productId, s, index)) {
      if (!opt.recommended || opt.unitPrice === null) continue;
      // В режиме «всё в одном магазине» аналог должен продаваться в том же магазине.
      const stores = s.shoppingStrategy === "single" && it.storeId ? [it.storeId] : s.storeIds;
      const altCost = stores
        .map((st) => index.quote(opt.product.id, it.toBuy, st)?.cost)
        .filter((c): c is number => c !== undefined)
        .reduce((a, b) => Math.min(a, b), Infinity);
      const savings = it.purchaseCost - altCost;
      if (savings >= 10 && altCost < it.purchaseCost * 0.85 && (!best || savings > best.savings))
        best = { productId: it.productId, alternativeId: opt.product.id, savings: Math.round(savings) };
    }
    if (best) out.push(best);
  }
  return out.sort((a, b) => b.savings - a.savings);
}
