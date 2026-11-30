import { macrosOf, type Macros } from "@/data/nutrition";
import type { Recipe, RecipeIngredient } from "@/domain/types";

/** КБЖУ на порцию по составу (ингредиенты указаны на 1 порцию). null, если состав пуст или есть продукт без данных. */
export function computeMacros(ingredients: RecipeIngredient[]): Macros | null {
  if (!ingredients.length) return null;
  try {
    return macrosOf(ingredients);
  } catch {
    return null;
  }
}

/** Есть ли у рецепта полные значения белков, жиров и углеводов. */
export function hasMacros(r: Pick<Recipe, "kcal" | "protein" | "fat" | "carbs">): boolean {
  return r.protein + r.fat + r.carbs > 0 && r.kcal > 0;
}

/**
 * Если в рецепте нет БЖУ (например, сайт-источник указал только калорийность или пользователь ничего не ввёл),
 * считаем все четыре значения по составу. Готовые значения не трогаем.
 */
export function withMacros<T extends Recipe>(r: T): T {
  if (hasMacros(r)) return r;
  const m = computeMacros(r.ingredients);
  return m ? { ...r, ...m } : r;
}
