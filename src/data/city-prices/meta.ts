// Создаётся скриптом scripts/shopoclick/build_ts.py, вручную не править.
/** Дата цен города (ГГГГ-ММ-ДД). Города без данных в приложении не показываются. */
export const CITY_PRICE_DATES: Record<string, string> = {"vrn": "2026-12-05", "msk": "2026-12-05"};

/** Магазины, у которых в городе есть реальные цены. */
export const CITY_STORE_IDS: Record<string, string[]> = {"vrn": ["ashan", "chizhik", "lenta", "magnit", "metro", "okey", "perekrestok", "pyaterochka"], "msk": ["ashan", "chizhik", "lenta", "magnit", "metro", "okey", "perekrestok", "pyaterochka"]};
