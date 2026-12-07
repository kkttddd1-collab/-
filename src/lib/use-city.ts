"use client";

import { DEFAULT_CITY_ID, isKnownCity } from "@/data/cities";
import { useApp } from "@/store/app-store";

/** Выбранный город (или Воронеж, пока человек не выбрал). */
export function useCityId(): string {
  return useApp((s) => (isKnownCity(s.settings.cityId) ? s.settings.cityId : DEFAULT_CITY_ID));
}

/** Человек уже выбирал город (или согласился с Воронежем). */
export function useCityChosen(): boolean {
  return useApp((s) => isKnownCity(s.settings.cityId));
}

/** «2026-12-05» → «05.12.2026». */
export const ruDate = (iso: string) => iso.split("-").reverse().join(".");
