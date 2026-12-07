import { cityPrices } from "@/services/price-providers";
import type { Catalog } from "@/domain/types";
import { PACKAGES, PRODUCTS } from "./products";
import { RECIPES } from "./recipes";
import { DEFAULT_CITY_ID } from "./cities";
import { storesOfCity } from "./stores";

/** Каталог из исходных данных (без БД) — для тестов, seed и офлайн-режима. */
export function buildDemoCatalog(cityId: string = DEFAULT_CITY_ID): Catalog {
  return {
    products: PRODUCTS,
    packages: PACKAGES.map(({ basePrice: _b, ...p }) => p),
    stores: storesOfCity(cityId),
    prices: cityPrices(cityId),
    recipes: RECIPES,
  };
}
