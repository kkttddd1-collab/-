import type { Store } from "@/domain/types";
import { CITY_STORE_IDS } from "./city-prices/meta";

const MAIN_STORES: Store[] = [
  { id: "pyaterochka", name: "Пятёрочка", color: "#E31E24", note: "Магазин у дома, широкий ассортимент" },
  { id: "magnit", name: "Магнит", color: "#D6001C", note: "Сеть у дома, частые акции" },
  { id: "chizhik", name: "Чижик", color: "#F5B700", note: "Дискаунтер: ниже цены, меньше ассортимент" },
];

/** Остальные сети с сайта shopoclick.ru. В каталог города попадают только те, по которым там набралось достаточно реальных цен (см. scripts/shopoclick). */
const OTHER_CHAINS: Store[] = [
  { id: "lenta", name: "Лента", color: "#0B4EA2", note: "Гипермаркет: большой выбор" },
  { id: "perekrestok", name: "Перекрёсток", color: "#0A8F45", note: "Супермаркет" },
  { id: "ashan", name: "Ашан", color: "#E2001A", note: "Гипермаркет" },
  { id: "metro", name: "Метро", color: "#003C7D", note: "Оптовый магазин" },
  { id: "okey", name: "О’КЕЙ", color: "#0072BC", note: "Гипермаркет" },
  { id: "pobeda", name: "Победа", color: "#D9242B", note: "Дискаунтер" },
  { id: "bristol", name: "Бристоль", color: "#B5121B", note: "Магазин у дома" },
  { id: "dixy", name: "Дикси", color: "#EE6A1B", note: "Магазин у дома" },
  { id: "verniy", name: "Верный", color: "#1D6FB8", note: "Магазин у дома" },
  { id: "monetka", name: "Монетка", color: "#7A3FA0", note: "Магазин у дома" },
  { id: "globus", name: "Глобус", color: "#3F9B3F", note: "Гипермаркет" },
];

const USED_IDS = new Set(Object.values(CITY_STORE_IDS).flat());

/** Все магазины, у которых есть реальные цены хотя бы в одном городе (в каталоге города — только его магазины, см. storesOfCity). */
export const STORES: Store[] = [...MAIN_STORES, ...OTHER_CHAINS].filter((s) => USED_IDS.has(s.id) || MAIN_STORES.includes(s));

/** Магазины города (с реальными ценами на shopoclick), основные сети — первыми. */
export function storesOfCity(cityId: string): Store[] {
  const ids = new Set(CITY_STORE_IDS[cityId] ?? []);
  return STORES.filter((s) => ids.has(s.id));
}

/**
 * Параметры генерации демо-цен по магазинам: общий коэффициент, разброс и отсутствующие товары.
 * Для магазинов города коэффициент заменяется уровнем реальных цен этого города (CityPriceData.factors, считает scripts/shopoclick/build_ts.py);
 * сети, которых здесь нет, получают разброс по умолчанию.
 */
export const DEMO_PRICE_PROFILE: Record<string, { factor: number; spread: number; missing: string[] }> = {
  pyaterochka: { factor: 1, spread: 0.05, missing: [] },
  magnit: { factor: 0.98, spread: 0.08, missing: ["tofu", "pasta_gf", "quinoa", "chia", "flax_seeds", "avocado", "ginger"] },
  chizhik: {
    factor: 0.87,
    spread: 0.06,
    missing: ["salmon", "shrimp", "squid", "olive_oil", "bread_gf", "pasta_gf", "mozzarella", "oat_milk", "tofu", "bulgur", "lactose_free_milk", "feta", "quinoa", "chia", "flax_seeds", "avocado", "almonds", "greek_yogurt", "whole_wheat_pasta", "whole_grain_bread", "pumpkin_seeds", "sweet_potato", "peanut_butter", "pink_salmon", "ginger", "brown_rice", "chickpeas"],
  },
};

export const DEFAULT_DEMO_PROFILE = { factor: 1, spread: 0.06, missing: [] as string[] };

export const DEMO_PRICES_DATE = "2026-11-01";
