import type { Product, Recipe } from "./types";

/** Продукты, из-за которых блюдо не считается «правильным питанием». */
const NOT_PP = new Set(["sausages", "ham", "sugar", "flour"]);

/**
 * «Правильное питание» (ПП): умеренная калорийность и жирность на порцию, достаточно белка,
 * без колбас, сахара и белой муки. Критерии зависят от приёма пищи.
 */
export function isHealthy(recipe: Recipe, products: Map<string, Product>): boolean {
  const snackOnly = recipe.mealTypes.every((m) => m === "snack");
  const breakfast = recipe.mealTypes.includes("breakfast") && !recipe.mealTypes.includes("lunch") && !recipe.mealTypes.includes("dinner");
  const maxKcal = snackOnly ? 300 : breakfast ? 450 : 550;
  const maxFat = snackOnly ? 14 : 22;
  const minProtein = snackOnly || breakfast ? 6 : 15;
  if (recipe.kcal > maxKcal || recipe.fat > maxFat || recipe.protein < minProtein) return false;
  for (const ing of recipe.ingredients) {
    if (NOT_PP.has(ing.productId)) return false;
    const p = products.get(ing.productId);
    // мёд допустим в небольшом количестве, прочие продукты с сахаром — нет
    if (p?.tags.includes("sugar") && !(ing.productId === "honey" && ing.amount <= 10)) return false;
    if (ing.productId === "butter" && ing.amount > 10) return false;
  }
  return true;
}
