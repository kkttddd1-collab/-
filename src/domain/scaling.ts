import type { PlannerSettings, Recipe, RecipeIngredient } from "./types";

/**
 * Количество «стандартных» порций на один приём пищи для семьи.
 * Взрослый × коэффициент взрослой порции + ребёнок × коэффициент детской порции.
 * Округляется вверх до половины порции.
 */
export function familyServings(
  s: Pick<PlannerSettings, "adults" | "children" | "adultPortion" | "childPortion">,
): number {
  const raw = s.adults * s.adultPortion + s.children * s.childPortion;
  if (raw <= 0) return 0;
  return Math.ceil(raw * 2) / 2;
}

export function peopleCount(s: Pick<PlannerSettings, "adults" | "children">): number {
  return s.adults + s.children;
}

/** Ингредиенты блюда на заданное количество порций с учётом замен продуктов. */
export function scaleIngredients(
  recipe: Recipe,
  servings: number,
  overrides: Record<string, string> = {},
): RecipeIngredient[] {
  return recipe.ingredients.map((ing) => ({
    productId: overrides[ing.productId] ?? ing.productId,
    amount: ing.amount * servings,
  }));
}

/** Итоговый бюджет на весь период с учётом режима «на человека». */
export function effectiveBudget(s: Pick<PlannerSettings, "budget" | "budgetScope" | "adults" | "children">): number {
  if (s.budgetScope === "person") return s.budget * Math.max(1, s.adults + s.children);
  return s.budget;
}
