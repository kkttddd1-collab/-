import list from "./cities.json";
import { CITY_PRICE_DATES, CITY_STORE_IDS } from "./city-prices/meta";

export interface City {
  id: string;
  name: string;
  /** Сайт-источник цен города (shopoclick). */
  host: string;
}

/** Город по умолчанию — пока человек не выбрал свой. */
export const DEFAULT_CITY_ID = "vrn";

/** Города, по которым в приложении есть реальные цены (порядок — как в cities.json: сначала Воронеж, дальше по числу жителей). */
export const CITIES: City[] = (list as City[]).filter((c) => c.id in CITY_PRICE_DATES);

export function cityById(id: string | null | undefined): City {
  return CITIES.find((c) => c.id === id) ?? CITIES.find((c) => c.id === DEFAULT_CITY_ID) ?? CITIES[0];
}

export const isKnownCity = (id: string | null | undefined): id is string => !!id && CITIES.some((c) => c.id === id);

/** Дата цен города на сайте-источнике (ГГГГ-ММ-ДД). */
export const cityPricesDate = (id: string) => CITY_PRICE_DATES[id] ?? CITY_PRICE_DATES[DEFAULT_CITY_ID];

/** Сколько магазинов с реальными ценами в городе. */
export const cityStoreCount = (id: string) => CITY_STORE_IDS[id]?.length ?? 0;
export const cityStoreIds = (id: string) => CITY_STORE_IDS[id] ?? [];

/** Подпись источника цен: обязательна на каждом экране с ценами (условие бесплатных данных Шопоклика). */
export const PRICES_ATTRIBUTION = { text: "Цены: Шопоклик", url: "https://shopoclick.ru/?utm_source=smart-cart&utm_medium=referral" } as const;
