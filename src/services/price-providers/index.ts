import { CATALOG_PRICES } from "@/data/catalog-prices";
import { DEFAULT_CITY_ID } from "@/data/cities";
import { CITY_PRICE_DATA } from "@/data/city-prices";
import { PACKAGES } from "@/data/products";
import { DEFAULT_DEMO_PROFILE, DEMO_PRICE_PROFILE, DEMO_PRICES_DATE, storesOfCity } from "@/data/stores";
import type { StorePrice } from "@/domain/types";

/**
 * Источник цен. Сейчас доступен только демонстрационный провайдер.
 * Для подключения реальных цен (API сети, агрегатор, парсер каталога) достаточно
 * реализовать этот интерфейс и зарегистрировать его в PROVIDERS.
 */
export interface PriceProvider {
  readonly id: string;
  readonly source: StorePrice["source"];
  /** Магазины, для которых провайдер умеет отдавать цены. */
  supports(storeId: string): boolean;
  /** Цены магазина в городе (cityId не указан — Воронеж). */
  fetchPrices(storeId: string, cityId?: string): Promise<StorePrice[]>;
}

/** Детерминированный хеш строки → [0, 1). */
function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

/** Округление «по-магазинному»: 287.3 → 289, 54 → 54.9. */
export function shelfPrice(v: number): number {
  if (v < 30) return Math.round(v * 10) / 10;
  return Math.max(1, Math.round(v / 10) * 10 - 1);
}

export class DemoPriceProvider implements PriceProvider {
  readonly id = "demo";
  readonly source = "demo" as const;

  supports(storeId: string) {
    return storeId in DEMO_PRICE_PROFILE || Object.values(CITY_PRICE_DATA).some((c) => storeId in c.factors);
  }

  /** Синхронная версия — используется в seed и тестах. Уровень цен берётся из реальных цен города, если они есть. */
  pricesFor(storeId: string, cityId: string = DEFAULT_CITY_ID): StorePrice[] {
    const base = DEMO_PRICE_PROFILE[storeId] ?? DEFAULT_DEMO_PROFILE;
    const profile = { ...base, factor: CITY_PRICE_DATA[cityId]?.factors[storeId] ?? base.factor };
    return PACKAGES.filter((p) => !profile.missing.includes(p.productId)).map((p) => {
      const jitter = 1 + (hash01(`${storeId}:${p.productId}`) * 2 - 1) * profile.spread;
      return {
        storeId,
        packageId: p.id,
        price: shelfPrice(p.basePrice * profile.factor * jitter),
        source: "demo" as const,
        updatedAt: DEMO_PRICES_DATE,
      };
    });
  }

  async fetchPrices(storeId: string, cityId?: string) {
    return this.pricesFor(storeId, cityId);
  }
}

/** Реальные цены из каталогов акций сетей (см. data/catalog-prices.ts) — собраны по Воронежу, в других городах не используются. */
export class CatalogPriceProvider implements PriceProvider {
  readonly id = "catalog";
  readonly source = "catalog" as const;

  supports(storeId: string) {
    return CATALOG_PRICES.some((p) => p.storeId === storeId);
  }

  pricesFor(storeId: string, cityId: string = DEFAULT_CITY_ID): StorePrice[] {
    if (cityId !== "vrn") return [];
    return CATALOG_PRICES.filter((p) => p.storeId === storeId).map(({ note: _note, ...p }) => p);
  }

  async fetchPrices(storeId: string, cityId?: string) {
    return this.pricesFor(storeId, cityId);
  }
}

/** Цены магазинов города с shopoclick.ru (см. data/city-prices и scripts/shopoclick). */
export class ShopoclickPriceProvider implements PriceProvider {
  readonly id = "shopoclick";
  readonly source = "catalog" as const;

  supports(storeId: string) {
    return Object.values(CITY_PRICE_DATA).some((c) => c.prices.some(([s]) => s === storeId));
  }

  pricesFor(storeId: string, cityId: string = DEFAULT_CITY_ID): StorePrice[] {
    const city = CITY_PRICE_DATA[cityId];
    if (!city) return [];
    return city.prices.filter(([s]) => s === storeId).map(([, packageId, price]) => ({ storeId, packageId, price, source: "catalog" as const, updatedAt: city.date }));
  }

  async fetchPrices(storeId: string, cityId?: string) {
    return this.pricesFor(storeId, cityId);
  }
}

/**
 * Цены системного магазина в городе, от менее надёжных к более надёжным: демо-цены → цены из каталогов акций (30.11, только Воронеж) → цены с shopoclick.
 * Для каждой упаковки побеждает самый свежий источник.
 */
export function systemPricesFor(storeId: string, cityId: string = DEFAULT_CITY_ID): StorePrice[] {
  const layers = [new DemoPriceProvider().pricesFor(storeId, cityId), new CatalogPriceProvider().pricesFor(storeId, cityId), new ShopoclickPriceProvider().pricesFor(storeId, cityId)];
  const byPackage = new Map<string, StorePrice>();
  for (const layer of layers) for (const p of layer) byPackage.set(p.packageId, p);
  return [...byPackage.values()];
}

/** Все системные цены города: магазин → цены (только магазины, которые есть в этом городе). */
export function cityPrices(cityId: string): StorePrice[] {
  return storesOfCity(cityId).flatMap((s) => systemPricesFor(s.id, cityId));
}

export const PROVIDERS: PriceProvider[] = [new ShopoclickPriceProvider(), new CatalogPriceProvider(), new DemoPriceProvider()];
