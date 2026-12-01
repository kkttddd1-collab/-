// Правки блюда в составленном меню: показатели с учётом ваших изменений.
import type { EntryCustom, PlanEntry, Recipe } from "./types";

export interface EntryView {
  name: string;
  timeMin: number;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  /** Цена блюда целиком (все порции). */
  cost: number;
  /** Какие поля изменены вами. */
  edited: { name: boolean; timeMin: boolean; nutrition: boolean; price: boolean };
}

const num = (v: number | undefined, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);

/** Показатели блюда: ваши правки заменяют расчётные значения. */
export function entryView(recipe: Recipe, entry: Pick<PlanEntry, "custom">, computedCost: number): EntryView {
  const c = entry.custom ?? {};
  return {
    name: c.name?.trim() || recipe.name,
    timeMin: num(c.timeMin, recipe.timeMin),
    kcal: num(c.kcal, recipe.kcal),
    protein: num(c.protein, recipe.protein),
    fat: num(c.fat, recipe.fat),
    carbs: num(c.carbs, recipe.carbs),
    cost: num(c.price, computedCost),
    edited: {
      name: !!c.name?.trim(),
      timeMin: c.timeMin !== undefined,
      nutrition: [c.kcal, c.protein, c.fat, c.carbs].some((v) => v !== undefined),
      price: c.price !== undefined,
    },
  };
}

/** Рецепт с подставленными вашими показателями (для итогов дня по питанию). */
export function recipeWithCustom(recipe: Recipe, entry: Pick<PlanEntry, "custom">): Recipe {
  const v = entryView(recipe, entry, 0);
  return { ...recipe, name: v.name, timeMin: v.timeMin, kcal: v.kcal, protein: v.protein, fat: v.fat, carbs: v.carbs };
}

/** Убирает пустые поля; если ничего не осталось — undefined. */
export function cleanCustom(c: EntryCustom): EntryCustom | undefined {
  const out: EntryCustom = {};
  if (c.name?.trim()) out.name = c.name.trim().slice(0, 80);
  for (const k of ["timeMin", "kcal", "protein", "fat", "carbs", "price"] as const) {
    const v = c[k];
    if (typeof v === "number" && Number.isFinite(v) && v >= 0) out[k] = Math.round(v * 100) / 100;
  }
  return Object.keys(out).length ? out : undefined;
}
