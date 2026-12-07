/** Цены магазинов одного города (файлы <город>.ts создаёт scripts/shopoclick/build_ts.py). */
export interface CityPriceData {
  /** Дата цен на сайте-источнике (ГГГГ-ММ-ДД). */
  date: string;
  /** Уровень цен магазина к базовым ценам каталога — по нему считаются демо-цены продуктов, которых нет на сайте. */
  factors: Record<string, number>;
  /** [магазин, упаковка, цена ₽] */
  prices: [storeId: string, packageId: string, price: number][];
}
