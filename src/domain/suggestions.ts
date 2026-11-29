import { checkRecipe } from "./filters";
import type { CatalogIndex } from "./pricing";
import type { PlannerSettings, Recipe } from "./types";

/** Продукты, которые обычно есть на кухне и не мешают подсказкам «из того, что есть». */
export const BASIC_PRODUCTS = new Set(["sunflower_oil", "sugar", "flour", "salt"]);

export interface CookSuggestion {
  recipe: Recipe;
  overrides: Record<string, string>;
  /** Доля ингредиентов, которые уже есть в нужном количестве (0..1). */
  coverage: number;
  /** Сколько ингредиентов из запасов используется. */
  usedStock: number;
  missing: { productId: string; amount: number }[];
}

/**
 * Подбирает блюда из имеющихся продуктов («Что приготовить сегодня?», «Использовать остатки»).
 * Аллергии и исключения соблюдаются всегда; время и способы готовки тоже.
 */
export function suggestFromStock(
  stock: Map<string, number>,
  s: PlannerSettings,
  index: CatalogIndex,
  servings: number,
  minCoverage = 0.5,
): CookSuggestion[] {
  const out: CookSuggestion[] = [];
  for (const recipe of index.recipes.values()) {
    const check = checkRecipe(recipe, s, index.products);
    if (!check.allowed) continue;
    let have = 0;
    let usedStock = 0;
    let counted = 0;
    const missing: { productId: string; amount: number }[] = [];
    for (const ing of recipe.ingredients) {
      const pid = check.overrides[ing.productId] ?? ing.productId;
      const need = ing.amount * servings;
      const avail = stock.get(pid) ?? 0;
      if (BASIC_PRODUCTS.has(pid) && avail <= 0) continue;
      counted++;
      if (avail + 1e-6 >= need) {
        have++;
        usedStock++;
      } else {
        if (avail > 0) usedStock++;
        missing.push({ productId: pid, amount: need - avail });
      }
    }
    const coverage = counted ? have / counted : 0;
    if (usedStock === 0 || coverage < minCoverage) continue;
    out.push({ recipe, overrides: check.overrides, coverage, usedStock, missing });
  }
  return out.sort((a, b) => b.coverage - a.coverage || b.usedStock - a.usedStock || a.recipe.timeMin - b.recipe.timeMin);
}
