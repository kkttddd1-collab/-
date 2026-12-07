import { CATALOG_PRICES } from "@/data/catalog-prices";
import { SHOPOCLICK_PRICES } from "@/data/shopoclick-prices";
import { PACKAGES } from "@/data/products";
import { DEMO_PRICE_PROFILE, DEMO_PRICES_DATE } from "@/data/stores";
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
  fetchPrices(storeId: string): Promise<StorePrice[]>;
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
    return storeId in DEMO_PRICE_PROFILE;
  }

  /** Синхронная версия — используется в seed и тестах. */
  pricesFor(storeId: string): StorePrice[] {
    const profile = DEMO_PRICE_PROFILE[storeId];
    if (!profile) return [];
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

  async fetchPrices(storeId: string) {
    return this.pricesFor(storeId);
  }
}

/** Реальные цены из каталогов акций сетей (см. data/catalog-prices.ts). */
export class CatalogPriceProvider implements PriceProvider {
  readonly id = "catalog";
  readonly source = "catalog" as const;

  supports(storeId: string) {
    return CATALOG_PRICES.some((p) => p.storeId === storeId);
  }

  pricesFor(storeId: string): StorePrice[] {
    return CATALOG_PRICES.filter((p) => p.storeId === storeId).map(({ note: _note, ...p }) => p);
  }

  async fetchPrices(storeId: string) {
    return this.pricesFor(storeId);
  }
}

/** Цены магазинов Воронежа с vrn.shopoclick.ru (см. data/shopoclick-prices.ts и scripts/shopoclick). */
export class ShopoclickPriceProvider implements PriceProvider {
  readonly id = "shopoclick";
  readonly source = "catalog" as const;

  supports(storeId: string) {
    return SHOPOCLICK_PRICES.some((p) => p.storeId === storeId);
  }

  pricesFor(storeId: string): StorePrice[] {
    return SHOPOCLICK_PRICES.filter((p) => p.storeId === storeId);
  }

  async fetchPrices(storeId: string) {
    return this.pricesFor(storeId);
  }
}

/**
 * Цены системных магазинов, от менее надёжных к более надёжным: демо-цены → цены из каталогов акций (30.11) → цены с shopoclick.
 * Для каждой упаковки побеждает самый свежий источник.
 */
export function systemPricesFor(storeId: string): StorePrice[] {
  const layers = [new DemoPriceProvider().pricesFor(storeId), new CatalogPriceProvider().pricesFor(storeId), new ShopoclickPriceProvider().pricesFor(storeId)];
  const byPackage = new Map<string, StorePrice>();
  for (const layer of layers) for (const p of layer) byPackage.set(p.packageId, p);
  return [...byPackage.values()];
}

export const PROVIDERS: PriceProvider[] = [new ShopoclickPriceProvider(), new CatalogPriceProvider(), new DemoPriceProvider()];
