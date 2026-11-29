import { choosePackages, unitPriceOf, round2, type Offer, type PackPlan } from "./packaging";
import type { Catalog, PackageOption, PriceSource, Product, Recipe, StorePrice } from "./types";

/** Быстрый доступ к каталогу: продукты, упаковки и цены по магазинам. */
export class CatalogIndex {
  readonly products = new Map<string, Product>();
  readonly recipes = new Map<string, Recipe>();
  private packagesByProduct = new Map<string, PackageOption[]>();
  private priceMap = new Map<string, StorePrice>();

  constructor(readonly catalog: Catalog) {
    for (const p of catalog.products) this.products.set(p.id, p);
    for (const r of catalog.recipes) this.recipes.set(r.id, r);
    for (const pkg of catalog.packages) {
      const list = this.packagesByProduct.get(pkg.productId) ?? [];
      list.push(pkg);
      this.packagesByProduct.set(pkg.productId, list);
    }
    for (const pr of catalog.prices) this.priceMap.set(`${pr.storeId}|${pr.packageId}`, pr);
  }

  packages(productId: string): PackageOption[] {
    return this.packagesByProduct.get(productId) ?? [];
  }

  offers(productId: string, storeId: string): Offer[] {
    const out: Offer[] = [];
    for (const pkg of this.packages(productId)) {
      const pr = this.priceMap.get(`${storeId}|${pkg.id}`);
      if (pr && pr.price > 0) out.push({ pkg, price: pr.price });
    }
    return out;
  }

  priceSource(productId: string, storeId: string): PriceSource | null {
    for (const pkg of this.packages(productId)) {
      const pr = this.priceMap.get(`${storeId}|${pkg.id}`);
      if (pr) return pr.source;
    }
    return null;
  }

  isAvailable(productId: string, storeId: string): boolean {
    return this.offers(productId, storeId).length > 0;
  }

  /** Минимальная цена за единицу продукта среди магазинов. */
  bestUnitPrice(productId: string, storeIds: string[]): number | null {
    const product = this.products.get(productId);
    if (!product) return null;
    let best: number | null = null;
    for (const s of storeIds) {
      for (const o of this.offers(productId, s)) {
        const up = unitPriceOf(o, product.unit);
        if (best === null || up < best) best = up;
      }
    }
    return best;
  }

  quote(productId: string, qty: number, storeId: string): PackPlan | null {
    const product = this.products.get(productId);
    if (!product) return null;
    return choosePackages(qty, this.offers(productId, storeId), product.unit);
  }
}

/**
 * Ориентировочная стоимость блюда: использованное количество × лучшая цена за единицу
 * (без учёта фасовки — фасовка учитывается в корзине).
 */
export function dishCost(
  index: CatalogIndex,
  recipe: Recipe,
  servings: number,
  storeIds: string[],
  overrides: Record<string, string> = {},
): number {
  let total = 0;
  for (const ing of recipe.ingredients) {
    const pid = overrides[ing.productId] ?? ing.productId;
    const up = index.bestUnitPrice(pid, storeIds);
    if (up !== null) total += up * ing.amount * servings;
  }
  return round2(total);
}
