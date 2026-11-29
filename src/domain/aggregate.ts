import { scaleIngredients } from "./scaling";
import type { MenuPlan, PantryItem, Recipe } from "./types";

export interface Need {
  productId: string;
  /** Суммарная потребность меню. */
  amount: number;
  /** Сколько возьмём из домашних запасов. */
  fromPantry: number;
  /** Сколько нужно купить (amount − fromPantry). */
  toBuy: number;
  /** Блюда, в которых используется продукт. */
  usedIn: string[];
}

export interface DishPortion {
  recipe: Recipe;
  servings: number;
  overrides?: Record<string, string>;
}

/** Объединяет одинаковые ингредиенты всех блюд в общую потребность. */
export function aggregateIngredients(dishes: DishPortion[]): Map<string, { amount: number; usedIn: string[] }> {
  const map = new Map<string, { amount: number; usedIn: string[] }>();
  for (const d of dishes) {
    for (const ing of scaleIngredients(d.recipe, d.servings, d.overrides)) {
      const cur = map.get(ing.productId) ?? { amount: 0, usedIn: [] };
      cur.amount += ing.amount;
      if (!cur.usedIn.includes(d.recipe.id)) cur.usedIn.push(d.recipe.id);
      map.set(ing.productId, cur);
    }
  }
  return map;
}

/** Вычитает имеющиеся дома продукты из потребности. */
export function applyPantry(
  agg: Map<string, { amount: number; usedIn: string[] }>,
  pantry: PantryItem[] = [],
): Need[] {
  const stock = new Map<string, number>();
  for (const p of pantry) stock.set(p.productId, (stock.get(p.productId) ?? 0) + p.amount);
  const needs: Need[] = [];
  for (const [productId, { amount, usedIn }] of agg) {
    const fromPantry = Math.min(amount, stock.get(productId) ?? 0);
    needs.push({ productId, amount, fromPantry, toBuy: Math.max(0, amount - fromPantry), usedIn });
  }
  return needs;
}

export function planDishes(plan: MenuPlan, recipesById: Map<string, Recipe>): DishPortion[] {
  const out: DishPortion[] = [];
  for (const day of plan.days) {
    for (const e of day.entries) {
      const recipe = recipesById.get(e.recipeId);
      if (!recipe) continue;
      out.push({ recipe, servings: e.servings, overrides: { ...plan.productOverrides, ...e.overrides } });
    }
  }
  return out;
}

export function computeNeeds(plan: MenuPlan, recipesById: Map<string, Recipe>, pantry?: PantryItem[]): Need[] {
  return applyPantry(aggregateIngredients(planDishes(plan, recipesById)), plan.settings.usePantry ? pantry : []);
}
