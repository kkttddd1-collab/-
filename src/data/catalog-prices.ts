import type { StorePrice } from "@/domain/types";

/**
 * Реальные цены из опубликованных каталогов акций (Нововоронеж / Воронежская область), 30.11.2026.
 * Источник — прайс-лист пользователя: Пятёрочка (24–30.11), Магнит у дома (25.11–1.12), Чижик (26.11–2.12).
 * Это НЕ кассовые цены и не полный ассортимент: у части позиций цена пересчитана на нашу фасовку
 * (пропорционально весу/объёму), у весовых товаров — цена за 1 кг. Остальные продукты остаются с демо-ценами.
 */
export const CATALOG_PRICES_DATE = "2026-11-30";

interface Entry {
  store: "pyaterochka" | "magnit" | "chizhik";
  /** Упаковка нашего каталога (id вида `<продукт>_<номер>`). */
  pkg: string;
  price: number;
  /** Что именно взято из каталога и как пересчитано. */
  note: string;
}

const E: Entry[] = [
  // Пятёрочка
  { store: "pyaterochka", pkg: "kiwi_0", price: 139.99, note: "Киви, за кг" },
  { store: "pyaterochka", pkg: "milk_0", price: 104.99, note: "Молоко «Домик в деревне» 3,2%, 950 г — ближайший аналог нашего 900 мл" },
  { store: "pyaterochka", pkg: "sausages_0", price: 151.86, note: "Сосиски «Папа может» 400 г 134,99 ₽ → на 450 г" },
  { store: "pyaterochka", pkg: "canned_tuna_0", price: 224.62, note: "Тунец SK 140 г 169,99 ₽ → на 185 г" },
  { store: "pyaterochka", pkg: "buckwheat_0", price: 89.99, note: "Гречка «Степь» ядрица, 900 г" },
  { store: "pyaterochka", pkg: "brown_rice_0", price: 94.99, note: "Рис Global Village бурый, 800 г" },
  // Магнит у дома
  { store: "magnit", pkg: "apple_0", price: 79.9, note: "Яблоки 800 г за 63,92 ₽ → за кг" },
  { store: "magnit", pkg: "avocado_0", price: 514.26, note: "Авокадо Хасс 350 г за 179,99 ₽ → за кг" },
  { store: "magnit", pkg: "tomato_0", price: 399.98, note: "Томаты Flamenco 450 г за 179,99 ₽ → за кг" },
  { store: "magnit", pkg: "pumpkin_0", price: 99.9, note: "Тыква баттернат ~2,3 кг за 229,77 ₽ → за кг" },
  { store: "magnit", pkg: "mushrooms_0", price: 131.99, note: "Шампиньоны 250 г 109,99 ₽ → на 300 г" },
  { store: "magnit", pkg: "milk_0", price: 97.7, note: "Молоко «Лебедяньмолоко» 3,2%, 875 мл 94,99 ₽ → на 900 мл" },
  { store: "magnit", pkg: "cream_0", price: 109.99, note: "Сливки «Магнит» 10%, 500 мл" },
  { store: "magnit", pkg: "pasta_penne_0", price: 59.99, note: "Макароны Chiffari Rigati, 450 г" },
  { store: "magnit", pkg: "buckwheat_0", price: 99.99, note: "Гречка «Агро-альянс Экстра», 900 г" },
  { store: "magnit", pkg: "tomato_canned_0", price: 123.19, note: "Мякоть томатов «Пиканта» 500 г 153,99 ₽ → на 400 г" },
  // Чижик
  { store: "chizhik", pkg: "tomato_paste_0", price: 77.4, note: "Томатная паста Greenola 380 г 109 ₽ → на 270 г" },
  { store: "chizhik", pkg: "oat_milk_0", price: 89, note: "Овсяный напиток BigBio, 1 л" },
];

export const CATALOG_PRICES: (StorePrice & { note: string })[] = E.map((e) => ({
  storeId: e.store,
  packageId: e.pkg,
  price: e.price,
  source: "catalog" as const,
  updatedAt: CATALOG_PRICES_DATE,
  note: e.note,
}));
