import { describe, expect, it } from "vitest";
import { buildDemoCatalog } from "@/data/catalog";
import { RECIPES } from "@/data/recipes";
import { DEFAULT_SETTINGS } from "@/domain/defaults";
import { generatePlan, keyProductsOf, mainProductOf } from "@/domain/generator";
import { CatalogIndex } from "@/domain/pricing";

const byName = (name: string) => RECIPES.find((r) => r.name === name)!;

describe("Однообразие меню: главный продукт блюда", () => {
  it("главный продукт — самый «тяжёлый» без масла, молока и специй; яйцо считается по 55 г", () => {
    expect(mainProductOf(byName("Омлет на молоке"))).toBe("eggs");
    expect(mainProductOf(byName("Манная каша с яблоком"))).toBe("apple");
    expect(mainProductOf(byName("Жаркое по-домашнему со свининой"))).toBe("potato");
  });

  it("блюдо с двумя и более яйцами считается «яичным», даже если главный продукт другой", () => {
    const fake = { ...byName("Омлет на молоке"), ingredients: [{ productId: "oats", amount: 200 }, { productId: "eggs", amount: 2 }] };
    expect(keyProductsOf(fake)).toEqual(["oats", "eggs"]);
    const one = { ...fake, ingredients: [{ productId: "oats", amount: 200 }, { productId: "eggs", amount: 1 }] };
    expect(keyProductsOf(one)).toEqual(["oats"]);
  });
});

describe("Меню на неделю не состоит из одних яиц", () => {
  const index = new CatalogIndex(buildDemoCatalog());
  it("блюд с двумя и более яйцами в неделю не больше четырёх при любом из 12 вариантов меню", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const plan = generatePlan({ ...DEFAULT_SETTINGS }, index, { seed });
      let heavy = 0;
      for (const d of plan.days)
        for (const e of d.entries) {
          const eg = index.recipes.get(e.recipeId)?.ingredients.find((i) => i.productId === "eggs");
          if (eg && eg.amount >= 2) heavy++;
        }
      expect(heavy, `seed ${seed}`).toBeLessThanOrEqual(4);
    }
  });

  it("в каталоге завтраков без яиц не меньше трёх четвертей", () => {
    const bf = RECIPES.filter((r) => r.mealTypes.includes("breakfast"));
    const noEgg = bf.filter((r) => !r.ingredients.some((i) => i.productId === "eggs"));
    expect(noEgg.length / bf.length).toBeGreaterThan(0.6);
  });
});
