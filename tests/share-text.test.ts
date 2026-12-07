import { describe, expect, it } from "vitest";
import { menuShareText, recipeShareText, shoppingShareText } from "@/domain/share-text";
import type { MenuPlan, Recipe } from "@/domain/types";

describe("текст для отправки", () => {
  it("меню: дни, приёмы пищи и названия блюд", () => {
    const plan = { days: [{ index: 0, entries: [{ id: "a", recipeId: "r1", mealType: "breakfast", servings: 2 }, { id: "b", recipeId: "r2", mealType: "dinner", servings: 2 }] }], settings: {}, warnings: [] } as unknown as MenuPlan;
    const t = menuShareText(plan, (id) => ({ r1: "Овсянка", r2: "Борщ" })[id]);
    expect(t).toContain("Меню на 1 день");
    expect(t).toContain("• Завтрак: Овсянка");
    expect(t).toContain("• Ужин: Борщ");
  });

  it("список покупок: пустые отделы не попадают, внизу итог", () => {
    const t = shoppingShareText([{ title: "Овощи", rows: [{ name: "Свёкла", qty: "1 кг" }] }, { title: "Мясо", rows: [] }], 1234);
    expect(t).toContain("Овощи\n• Свёкла — 1 кг");
    expect(t).not.toContain("Мясо");
    expect(t).toMatch(/Итого примерно 1\s?234/);
  });

  it("рецепт: ингредиенты и пронумерованные шаги", () => {
    const r = { name: "Каша", timeMin: 10, kcal: 200, steps: ["Сварить", "Подать"], ingredients: [] } as unknown as Recipe;
    const t = recipeShareText(r, ["Овсянка 50 г"]);
    expect(t).toContain("• Овсянка 50 г");
    expect(t).toContain("1. Сварить");
    expect(t).toContain("2. Подать");
  });
});
