// Создаётся скриптом scripts/shopoclick/build_ts.py, вручную не править.
import type { CityPriceData } from "./types";
import vrn from "./vrn";
import msk from "./msk";
import spb from "./spb";

/** Цены магазинов по городам (id города → данные). Подключается только на сервере и в seed. */
export const CITY_PRICE_DATA: Record<string, CityPriceData> = { vrn, msk, spb };
