import type { StorePrice } from "@/domain/types";

/**
 * Цены магазинов Воронежа с сайта vrn.shopoclick.ru. Файл создаётся скриптом scripts/shopoclick (fetch.py + build_ts.py), вручную не править.
 * Пока цены не загружены — список пуст, и каталог использует прежние цены.
 */
export const SHOPOCLICK_PRICES_DATE = "2026-12-05";

export const SHOPOCLICK_PRICES: StorePrice[] = [];

/** Коэффициент цен магазина к базовым ценам каталога (для демо-цен продуктов, которых нет на сайте). */
export const SHOPOCLICK_FACTORS: Record<string, number> = {};
