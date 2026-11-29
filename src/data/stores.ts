import type { Store } from "@/domain/types";

export const STORES: Store[] = [
  { id: "pyaterochka", name: "Пятёрочка", color: "#E31E24", note: "Магазин у дома, широкий ассортимент" },
  { id: "magnit", name: "Магнит", color: "#D6001C", note: "Сеть у дома, частые акции" },
  { id: "chizhik", name: "Чижик", color: "#F5B700", note: "Дискаунтер: ниже цены, меньше ассортимент" },
];

/** Параметры генерации демо-цен по магазинам: общий коэффициент, разброс и отсутствующие товары. */
export const DEMO_PRICE_PROFILE: Record<string, { factor: number; spread: number; missing: string[] }> = {
  pyaterochka: { factor: 1, spread: 0.05, missing: [] },
  magnit: { factor: 0.98, spread: 0.08, missing: ["tofu", "pasta_gf"] },
  chizhik: {
    factor: 0.87,
    spread: 0.06,
    missing: ["salmon", "shrimp", "squid", "olive_oil", "bread_gf", "pasta_gf", "mozzarella", "oat_milk", "tofu", "bulgur", "lactose_free_milk", "feta"],
  },
};

export const DEMO_PRICES_DATE = "2026-11-01";
