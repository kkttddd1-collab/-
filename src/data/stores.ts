import type { Store } from "@/domain/types";
import { SHOPOCLICK_FACTORS } from "./shopoclick-prices";

const MAIN_STORES: Store[] = [
  { id: "pyaterochka", name: "Пятёрочка", color: "#E31E24", note: "Магазин у дома, широкий ассортимент" },
  { id: "magnit", name: "Магнит", color: "#D6001C", note: "Сеть у дома, частые акции" },
  { id: "chizhik", name: "Чижик", color: "#F5B700", note: "Дискаунтер: ниже цены, меньше ассортимент" },
];

/** Остальные сети Воронежа с сайта vrn.shopoclick.ru. В каталог попадают только те, по которым набралось достаточно реальных цен (см. scripts/shopoclick). */
const SHOPOCLICK_STORES: Store[] = [
  { id: "lenta", name: "Лента", color: "#0B4EA2", note: "Гипермаркет: большой выбор, цены с shopoclick" },
  { id: "perekrestok", name: "Перекрёсток", color: "#0A8F45", note: "Супермаркет, цены с shopoclick" },
  { id: "ashan", name: "Ашан", color: "#E2001A", note: "Гипермаркет, цены с shopoclick" },
  { id: "metro", name: "Метро", color: "#003C7D", note: "Оптовый магазин, цены с shopoclick" },
  { id: "okey", name: "О’КЕЙ", color: "#0072BC", note: "Гипермаркет, цены с shopoclick" },
  { id: "pobeda", name: "Победа", color: "#D9242B", note: "Дискаунтер, цены с shopoclick" },
  { id: "bristol", name: "Бристоль", color: "#B5121B", note: "Магазин у дома, цены с shopoclick" },
].filter((s) => s.id in SHOPOCLICK_FACTORS);

export const STORES: Store[] = [...MAIN_STORES, ...SHOPOCLICK_STORES];

/** Параметры генерации демо-цен по магазинам: общий коэффициент, разброс и отсутствующие товары. */
export const DEMO_PRICE_PROFILE: Record<string, { factor: number; spread: number; missing: string[] }> = {
  // демо-цены продуктов, которых нет на сайте: на уровне реальных цен сети (коэффициент считает scripts/shopoclick/build_ts.py)
  ...Object.fromEntries(SHOPOCLICK_STORES.map((s) => [s.id, { factor: SHOPOCLICK_FACTORS[s.id], spread: 0.06, missing: [] as string[] }])),
  pyaterochka: { factor: 1, spread: 0.05, missing: [] },
  magnit: { factor: 0.98, spread: 0.08, missing: ["tofu", "pasta_gf", "quinoa", "chia", "flax_seeds", "avocado", "ginger"] },
  chizhik: {
    factor: 0.87,
    spread: 0.06,
    missing: ["salmon", "shrimp", "squid", "olive_oil", "bread_gf", "pasta_gf", "mozzarella", "oat_milk", "tofu", "bulgur", "lactose_free_milk", "feta", "quinoa", "chia", "flax_seeds", "avocado", "almonds", "greek_yogurt", "whole_wheat_pasta", "whole_grain_bread", "pumpkin_seeds", "sweet_potato", "peanut_butter", "pink_salmon", "ginger", "brown_rice", "chickpeas"],
  },
};

export const DEMO_PRICES_DATE = "2026-11-01";
