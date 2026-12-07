// Создаётся скриптом scripts/shopoclick/build_ts.py, вручную не править.
import type { CityPriceData } from "./types";
import vrn from "./vrn";
import msk from "./msk";
import spb from "./spb";
import kazan from "./kazan";
import nn from "./nn";
import ros from "./ros";
import krasnodar from "./krasnodar";
import ufa from "./ufa";

/** Цены магазинов по городам (id города → данные). Подключается только на сервере и в seed. */
export const CITY_PRICE_DATA: Record<string, CityPriceData> = { vrn, msk, spb, kazan, nn, ros, krasnodar, ufa };
