import { describe, expect, it } from "vitest";
import { RECIPES } from "@/data/recipes";

/** Деликатные рецепты (мягкие для кишечника): без жарки, жирного, острого, бобовых, грибов, свинины и т. п. */
const BANNED = new Set([
  "pork", "minced_meat", "sausages", "ham", "herring", "garlic", "mushrooms", "beans", "green_peas", "lentils", "chickpeas",
  "radish", "rye_bread", "sugar", "flour", "peanuts", "sunflower_oil", "sour_cream", "cream", "butter",
]);
const gentle = RECIPES.filter((r) => r.gentle);

describe("деликатные рецепты", () => {
  it("их достаточно и они покрывают все приёмы пищи", () => {
    expect(gentle.length).toBeGreaterThanOrEqual(40);
    for (const m of ["breakfast", "lunch", "dinner", "snack"] as const) {
      expect(gentle.filter((r) => r.mealTypes.includes(m)).length, m).toBeGreaterThanOrEqual(6);
    }
  });

  it("без запрещённых продуктов", () => {
    for (const r of gentle) {
      const bad = r.ingredients.filter((i) => BANNED.has(i.productId)).map((i) => i.productId);
      expect(bad, r.id).toEqual([]);
    }
  });

  it("без жарки на сковороде и гриле", () => {
    for (const r of gentle) {
      expect(r.methods.filter((m) => m === "pan" || m === "grill"), r.id).toEqual([]);
      expect(r.steps.join(" ").toLowerCase().replace(/без обжарива\S*/g, ""), r.id).not.toMatch(/обжар|пассеру|жарьте/);
    }
  });

  it("не слишком жирные", () => {
    for (const r of gentle) expect(r.fat, r.id).toBeLessThanOrEqual(16);
  });

  it("новые деликатные рецепты имеют префикс g_", () => {
    expect(gentle.filter((r) => r.id.startsWith("g_")).length).toBeGreaterThanOrEqual(30);
  });
});
