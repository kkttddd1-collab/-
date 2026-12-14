import type { MealType, MenuPlan, Recipe } from "@/domain/types";
import { formatMoney } from "@/domain/units";
import { recipeTimeLabel } from "@/lib/recipe-time";

const MEALS: Record<MealType, string> = { breakfast: "Завтрак", lunch: "Обед", dinner: "Ужин", snack: "Перекус" };

const dayWord = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? "день" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "дня" : "дней");

/** Меню текстом для отправки в мессенджер. */
export function menuShareText(plan: MenuPlan, recipeName: (id: string) => string | undefined): string {
  const lines = [`Меню на ${plan.days.length} ${dayWord(plan.days.length)}`, ""];
  for (const d of plan.days) {
    lines.push(`День ${d.index + 1}`);
    for (const e of d.entries) lines.push(`• ${MEALS[e.mealType]}: ${recipeName(e.recipeId) ?? "блюдо"}`);
    lines.push("");
  }
  return lines.join("\n").trim();
}

export interface ShareListGroup {
  title: string;
  rows: { name: string; qty: string }[];
}

/** Список покупок текстом: по отделам, без уже купленного. */
export function shoppingShareText(groups: ShareListGroup[], total: number): string {
  const lines = ["Список покупок", ""];
  for (const g of groups) {
    if (!g.rows.length) continue;
    lines.push(g.title);
    for (const r of g.rows) lines.push(`• ${r.name}${r.qty ? ` — ${r.qty}` : ""}`);
    lines.push("");
  }
  lines.push(`Итого примерно ${formatMoney(total)}`);
  return lines.join("\n").trim();
}

/** Рецепт текстом: название, время, ингредиенты и шаги. */
export function recipeShareText(recipe: Recipe, ingredientLines: string[]): string {
  const lines = [recipe.name, `${recipeTimeLabel(recipe)} · ${recipe.kcal} ккал на порцию`, "", "Ингредиенты", ...ingredientLines.map((l) => `• ${l}`)];
  if (recipe.steps.length) lines.push("", "Приготовление", ...recipe.steps.map((s, i) => `${i + 1}. ${s}`));
  return lines.join("\n");
}
