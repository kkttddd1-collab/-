import { describe, expect, it } from "vitest";
import { cleanCustom, entryView, recipeWithCustom } from "@/domain/entry-custom";
import { setEntryCustom } from "@/domain/plan-ops";
import type { MenuPlan, Recipe } from "@/domain/types";

const recipe = { id: "r", name: "Борщ", emoji: "", mealTypes: ["lunch"], timeMin: 60, methods: ["boil"], kcal: 480, protein: 14, fat: 11, carbs: 28, ingredients: [], steps: [] } as unknown as Recipe;

describe("правки блюда в меню", () => {
  it("без правок значения из рецепта и расчёта", () => {
    const v = entryView(recipe, {}, 92);
    expect(v).toMatchObject({ name: "Борщ", timeMin: 60, kcal: 480, cost: 92 });
    expect(v.edited).toEqual({ name: false, timeMin: false, nutrition: false, price: false });
  });
  it("правки заменяют только свои поля", () => {
    const v = entryView(recipe, { custom: { kcal: 400, price: 150, name: " Мой борщ " } }, 92);
    expect(v).toMatchObject({ name: "Мой борщ", kcal: 400, protein: 14, cost: 150 });
    expect(v.edited).toMatchObject({ name: true, nutrition: true, price: true, timeMin: false });
    expect(recipeWithCustom(recipe, { custom: { kcal: 400 } }).kcal).toBe(400);
  });
  it("ноль — это допустимая цена, а пустое — нет правки", () => {
    expect(entryView(recipe, { custom: { price: 0 } }, 92).cost).toBe(0);
    expect(cleanCustom({ name: "  ", kcal: Number.NaN })).toBeUndefined();
    expect(cleanCustom({ kcal: 350.456 })).toEqual({ kcal: 350.46 });
  });
  it("сохраняется в плане и снимается", () => {
    const plan = { days: [{ index: 0, entries: [{ id: "e1", recipeId: "r", mealType: "lunch", servings: 2 }] }] } as unknown as MenuPlan;
    const p1 = setEntryCustom(plan, "e1", { kcal: 300 });
    expect(p1.days[0].entries[0].custom).toEqual({ kcal: 300 });
    expect(setEntryCustom(p1, "e1", undefined).days[0].entries[0].custom).toBeUndefined();
  });
});
