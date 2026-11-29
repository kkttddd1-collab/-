import { DemoPriceProvider } from "@/services/price-providers";
import type { Catalog } from "@/domain/types";
import { PACKAGES, PRODUCTS } from "./products";
import { RECIPES } from "./recipes";
import { STORES } from "./stores";

/** Каталог из исходных данных (без БД) — для тестов, seed и офлайн-режима. */
export function buildDemoCatalog(): Catalog {
  const demo = new DemoPriceProvider();
  return {
    products: PRODUCTS,
    packages: PACKAGES.map(({ basePrice: _b, ...p }) => p),
    stores: STORES,
    prices: STORES.flatMap((s) => demo.pricesFor(s.id)),
    recipes: RECIPES,
  };
}
