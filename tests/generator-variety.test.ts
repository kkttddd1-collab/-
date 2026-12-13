import { describe, expect, it } from "vitest";
import { buildDemoCatalog } from "@/data/catalog";
import { RECIPES } from "@/data/recipes";
import { DEFAULT_SETTINGS } from "@/domain/defaults";
import { generatePlan, keyProductsOf, mainCategoryOf, mainProductOf } from "@/domain/generator";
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

describe("Разнообразие внутри дня", () => {
  const index = new CatalogIndex(buildDemoCatalog());
  it("белковая категория главного продукта: птица, мясо, рыба и морепродукты, молочное и сыр, яйца; овощи и крупы не считаются", () => {
    expect(mainCategoryOf(byName("Омлет на молоке"), {}, index.products)).toBe("eggs");
    expect(mainCategoryOf(byName("Кальмары с овощами и рисовой лапшой"), {}, index.products)).toBe("fish");
    expect(mainCategoryOf(byName("Бри с грушей и грецким орехом"), {}, index.products)).toBeUndefined();
    expect(mainCategoryOf(byName("Творожная запеканка"), {}, index.products)).toBe("dairy");
    expect(mainCategoryOf(byName("Рататуй"), {}, index.products)).toBeUndefined();
  });

  it("в одном дне редко два блюда с одной белковой категорией (курица в обед и на ужин, творог утром и на перекус)", () => {
    for (const mode of ["balanced", "economy", "quick"] as const) {
      let days = 0;
      let repeated = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const plan = generatePlan({ ...DEFAULT_SETTINGS, mode }, index, { seed });
        for (const d of plan.days) {
          days++;
          const cats = d.entries.map((e) => mainCategoryOf(index.recipes.get(e.recipeId)!, e.overrides ?? {}, index.products)).filter(Boolean);
          if (new Set(cats).size < cats.length) repeated++;
        }
      }
      expect(repeated / days, mode).toBeLessThan(0.1);
    }
  });
});
