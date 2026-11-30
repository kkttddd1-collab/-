import { describe, expect, it } from "vitest";
import { RECIPES } from "@/data/recipes";
import type { Recipe } from "@/domain/types";
import { computeMacros, hasMacros, withMacros } from "@/lib/recipe-macros";

const base: Recipe = {
  id: "custom_x", name: "Овсяноблин", emoji: "", mealTypes: ["breakfast"], timeMin: 15, methods: ["pan"],
  kcal: 0, protein: 0, fat: 0, carbs: 0, steps: ["Смешайте."], custom: true,
  ingredients: [{ productId: "oats", amount: 30 }, { productId: "banana", amount: 60 }, { productId: "eggs", amount: 0.5 }],
};

describe("КБЖУ рецептов", () => {
  it("считает белки, жиры и углеводы по составу на порцию", () => {
    const m = computeMacros(base.ingredients)!;
    // 30 г хлопьев + 60 г банана + пол-яйца (≈27,5 г)
    // хлопья 30 г ≈103 ккал, банан 60 г ≈58, яйцо ½ ≈39 → около 200 ккал
    expect(m).toEqual({ kcal: 200, protein: 8, fat: 5, carbs: 31 });
  });
  it("дополняет рецепт, у которого сайт указал только калорийность", () => {
    const partial = { ...base, kcal: 130 };
    expect(hasMacros(partial)).toBe(false);
    const full = withMacros(partial);
    expect(hasMacros(full)).toBe(true);
    expect(full.protein + full.fat + full.carbs).toBeGreaterThan(0);
  });
  it("не трогает рецепт с готовыми значениями", () => {
    const ready = { ...base, kcal: 300, protein: 10, fat: 8, carbs: 45 };
    expect(withMacros(ready)).toBe(ready);
  });
  it("возвращает исходный рецепт, если состав неизвестен", () => {
    const unknown = { ...base, ingredients: [{ productId: "nope", amount: 10 }] };
    expect(withMacros(unknown)).toEqual(unknown);
    expect(computeMacros([])).toBeNull();
  });
  it("у всех встроенных рецептов БЖУ заданы", () => {
    for (const r of RECIPES) expect(hasMacros(r), r.id).toBe(true);
  });
});
