/** Подпись ожидания: «ночь», «2 ч», «1,5 ч», «30 мин». */
export function waitLabel(min: number): string {
  if (min >= 360) return "ночь";
  if (min >= 60) return `${String(Math.round(min / 30) / 2).replace(".", ",")} ч`;
  return `${min} мин`;
}

/** «10 мин» или «10 мин + ночь», если блюдо нужно начать заранее. */
export function recipeTimeLabel(r: { timeMin: number; waitMin?: number }): string {
  return r.waitMin ? `${r.timeMin} мин + ${waitLabel(r.waitMin)}` : `${r.timeMin} мин`;
}

/** Сколько всего пройдёт до готового блюда (готовка + ожидание). */
export function totalTimeMin(r: { timeMin: number; waitMin?: number }): number {
  return r.timeMin + (r.waitMin ?? 0);
}
