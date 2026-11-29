import { describe, expect, it } from "vitest";
import { buildDemoCatalog } from "@/data/catalog";
import { aggregateIngredients, applyPantry, computeNeeds } from "@/domain/aggregate";
import { basketTotals, buildBasket } from "@/domain/basket";
import { compareStores } from "@/domain/compare";
import { DEFAULT_SETTINGS } from "@/domain/defaults";
import { checkRecipe, isSafe } from "@/domain/filters";
import { generatePlan, planPurchaseCost, replaceEntry } from "@/domain/generator";
import { choosePackages, type Offer } from "@/domain/packaging";
import { CatalogIndex } from "@/domain/pricing";
import { effectiveBudget, familyServings, scaleIngredients } from "@/domain/scaling";
import { applyProductSubstitution } from "@/domain/substitutions";
import type { Catalog, MenuPlan, PlannerSettings, Recipe } from "@/domain/types";

const recipe = (id: string, ings: [string, number][], extra: Partial<Recipe> = {}): Recipe => ({
  id,
  name: id,
  emoji: "",
  mealTypes: ["lunch"],
  timeMin: 20,
  methods: ["pan"],
  kcal: 300,
  protein: 20,
  fat: 10,
  carbs: 30,
  ingredients: ings.map(([productId, amount]) => ({ productId, amount })),
  steps: [],
  ...extra,
});

const pkg = (id: string, size: number, loose = false) => ({ id, productId: "x", size, label: `${size}`, loose });

describe("Суммирование ингредиентов", () => {
  it("объединяет одинаковые продукты из разных блюд: 500 г + 300 г = 800 г", () => {
    const a = recipe("a", [["chicken_fillet", 250], ["onion", 50]]);
    const b = recipe("b", [["chicken_fillet", 150]]);
    const agg = aggregateIngredients([
      { recipe: a, servings: 2 },
      { recipe: b, servings: 2 },
    ]);
    expect(agg.get("chicken_fillet")?.amount).toBe(800);
    expect(agg.get("chicken_fillet")?.usedIn).toEqual(["a", "b"]);
    expect(agg.get("onion")?.amount).toBe(100);
  });

  it("вычитает продукты, которые уже есть дома", () => {
    const agg = aggregateIngredients([{ recipe: recipe("a", [["rice", 100]]), servings: 4 }]);
    const [need] = applyPantry(agg, [{ productId: "rice", amount: 150 }]);
    expect(need).toMatchObject({ amount: 400, fromPantry: 150, toBuy: 250 });
  });

  it("не уходит в минус, если дома больше, чем нужно", () => {
    const agg = aggregateIngredients([{ recipe: recipe("a", [["rice", 100]]), servings: 1 }]);
    const [need] = applyPantry(agg, [{ productId: "rice", amount: 900 }]);
    expect(need.toBuy).toBe(0);
    expect(need.fromPantry).toBe(100);
  });
});

describe("Расчёт количества упаковок", () => {
  it("гречка: нужно 300 г, упаковка 900 г → 1 упаковка, остаток 600 г", () => {
    const plan = choosePackages(300, [{ pkg: pkg("b", 900), price: 99 }], "g")!;
    expect(plan.picks).toHaveLength(1);
    expect(plan.picks[0].count).toBe(1);
    expect(plan.purchasedQty).toBe(900);
    expect(plan.leftover).toBe(600);
    expect(plan.cost).toBe(99);
  });

  it("берёт несколько упаковок, если одной не хватает", () => {
    const plan = choosePackages(1100, [{ pkg: pkg("m", 500), price: 300 }], "g")!;
    expect(plan.picks[0].count).toBe(3);
    expect(plan.cost).toBe(900);
    expect(plan.leftover).toBe(400);
  });

  it("выбирает самую дешёвую комбинацию фасовок", () => {
    const offers: Offer[] = [
      { pkg: pkg("s", 500), price: 300 },
      { pkg: pkg("l", 1000), price: 550 },
    ];
    // 1300 г: 1000+500 = 850 ₽ дешевле, чем 3×500 = 900 ₽ и 2×1000 = 1100 ₽
    const plan = choosePackages(1300, offers, "g")!;
    expect(plan.cost).toBe(850);
    expect(plan.purchasedQty).toBe(1500);
  });

  it("при равной цене выбирает вариант с меньшим остатком", () => {
    const offers: Offer[] = [
      { pkg: pkg("s", 400), price: 200 },
      { pkg: pkg("l", 1000), price: 200 },
    ];
    expect(choosePackages(350, offers, "g")!.leftover).toBe(50);
  });

  it("весовой товар покупается кратно шагу, цена — за кг", () => {
    const plan = choosePackages(320, [{ pkg: pkg("loose", 50, true), price: 200 }], "g")!;
    expect(plan.purchasedQty).toBe(350);
    expect(plan.cost).toBe(70);
  });

  it("штучный товар: 7 яиц → 1 десяток", () => {
    const plan = choosePackages(7, [{ pkg: pkg("e", 10), price: 119 }], "pcs")!;
    expect(plan.picks[0].count).toBe(1);
    expect(plan.leftover).toBe(3);
  });

  it("возвращает null, если продукта нет в продаже", () => {
    expect(choosePackages(100, [], "g")).toBeNull();
  });
});

describe("Расчёт стоимости корзины", () => {
  const catalog: Catalog = {
    products: [
      { id: "rice", name: "Рис", category: "grains", unit: "g", tags: [], allergens: [] },
      { id: "tomato", name: "Помидоры", category: "vegetables", unit: "g", tags: [], allergens: [] },
    ],
    packages: [
      { id: "rice_0", productId: "rice", size: 900, label: "900 г" },
      { id: "tomato_0", productId: "tomato", size: 50, label: "на развес", loose: true },
    ],
    stores: [
      { id: "a", name: "A", color: "" },
      { id: "b", name: "B", color: "" },
    ],
    prices: [
      { storeId: "a", packageId: "rice_0", price: 100, source: "demo", updatedAt: "" },
      { storeId: "b", packageId: "rice_0", price: 90, source: "demo", updatedAt: "" },
      { storeId: "a", packageId: "tomato_0", price: 200, source: "demo", updatedAt: "" },
      { storeId: "b", packageId: "tomato_0", price: 260, source: "demo", updatedAt: "" },
    ],
    recipes: [],
  };
  const index = new CatalogIndex(catalog);
  const needs = [
    { productId: "rice", amount: 300, fromPantry: 0, toBuy: 300, usedIn: [] },
    { productId: "tomato", amount: 500, fromPantry: 0, toBuy: 500, usedIn: [] },
  ];

  it("разделяет стоимость использованного и фактическую сумму покупки", () => {
    const items = buildBasket(index, needs, { storeIds: ["a"], strategy: "single" });
    const t = basketTotals(items);
    expect(t.purchaseCost).toBe(100 + 100); // упаковка риса + 0,5 кг помидоров
    expect(t.usedCost).toBeCloseTo(100 / 3 + 100, 1); // 300 из 900 г риса
    expect(t.leftoverValue).toBeCloseTo(t.purchaseCost - t.usedCost, 2);
  });

  it("стратегия «в разных магазинах» берёт каждый продукт там, где дешевле", () => {
    const items = buildBasket(index, needs, { storeIds: ["a", "b"], strategy: "split" });
    expect(items.find((i) => i.productId === "rice")?.storeId).toBe("b");
    expect(items.find((i) => i.productId === "tomato")?.storeId).toBe("a");
    expect(basketTotals(items).purchaseCost).toBe(90 + 100);
  });

  it("приоритетный магазин используется в стратегии «в одном магазине»", () => {
    const items = buildBasket(index, needs, { storeIds: ["a", "b"], strategy: "single", priorityStoreId: "b" });
    expect(items.every((i) => i.storeId === "b")).toBe(true);
  });

  it("сравнение магазинов показывает экономию от разделения покупок", () => {
    const cmp = compareStores(index, needs, ["a", "b"]);
    expect(cmp.stores.find((s) => s.storeId === "a")?.fullTotal).toBe(200);
    expect(cmp.stores.find((s) => s.storeId === "b")?.fullTotal).toBe(220);
    expect(cmp.bestSingleStoreId).toBe("a");
    expect(cmp.splitTotal).toBe(190);
    expect(cmp.splitSavings).toBe(10);
  });
});

describe("Масштабирование порций", () => {
  it("учитывает взрослых, детей и коэффициенты порций", () => {
    expect(familyServings({ adults: 2, children: 1, adultPortion: 1, childPortion: 0.6 })).toBe(3); // 2.6 → 3
    expect(familyServings({ adults: 2, children: 0, adultPortion: 1.2, childPortion: 0.6 })).toBe(2.5); // 2.4 → 2.5
    expect(familyServings({ adults: 1, children: 0, adultPortion: 1, childPortion: 0.6 })).toBe(1);
  });

  it("умножает количество ингредиентов на число порций и применяет замены", () => {
    const r = recipe("r", [["turkey_fillet", 130], ["rice", 70]]);
    expect(scaleIngredients(r, 3, { turkey_fillet: "chicken_fillet" })).toEqual([
      { productId: "chicken_fillet", amount: 390 },
      { productId: "rice", amount: 210 },
    ]);
  });

  it("бюджет «на человека» умножается на состав семьи", () => {
    expect(effectiveBudget({ budget: 2000, budgetScope: "person", adults: 2, children: 1 })).toBe(6000);
    expect(effectiveBudget({ budget: 2000, budgetScope: "family", adults: 2, children: 1 })).toBe(2000);
  });
});

describe("Проверка исключённых продуктов и аллергий", () => {
  const catalog = buildDemoCatalog();
  const index = new CatalogIndex(catalog);
  const s = (patch: Partial<PlannerSettings>): PlannerSettings => ({ ...DEFAULT_SETTINGS, ...patch });

  it("блюдо с аллергеном недопустимо, даже если продукт отмечен как любимый", () => {
    const shrimp = index.recipes.get("shrimp_pasta")!;
    const res = checkRecipe(shrimp, s({ allergens: ["shellfish"], preferences: { shrimp: "like" } }), index.products);
    // Замена кальмаром тоже недопустима — тоже аллерген
    expect(res.allowed).toBe(false);
    expect(res.reasons.some((r) => r.kind === "allergy")).toBe(true);
  });

  it("исключённый продукт автоматически заменяется аналогом", () => {
    const r = index.recipes.get("turkey_bulgur")!;
    const res = checkRecipe(r, s({ preferences: { turkey_fillet: "exclude" } }), index.products);
    expect(res.allowed).toBe(true);
    expect(res.overrides.turkey_fillet).toBe("chicken_fillet");
  });

  it("текстовая аллергия («орехи», «креветки») отсекает продукты по названию", () => {
    const res = checkRecipe(index.recipes.get("shrimp_pasta")!, s({ customAllergies: ["креветки", "кальмар"] }), index.products);
    expect(res.allowed).toBe(false);
  });

  it("вегетарианский режим исключает мясо, птицу и рыбу", () => {
    const veg = s({ diet: { ...DEFAULT_SETTINGS.diet, vegetarian: true } });
    expect(checkRecipe(index.recipes.get("borscht")!, veg, index.products).allowed).toBe(false);
    expect(checkRecipe(index.recipes.get("vegetable_ragout")!, veg, index.products).allowed).toBe(true);
  });

  it("сгенерированное меню не содержит аллергенов ни в одном блюде", () => {
    const settings = s({ allergens: ["milk", "gluten", "eggs"], days: 14, meals: { breakfast: true, lunch: true, dinner: true, snack: true }, budget: 50000 });
    const plan = generatePlan(settings, index, { seed: 42 });
    const entries = plan.days.flatMap((d) => d.entries);
    expect(entries.length).toBeGreaterThan(20);
    for (const e of entries) {
      const r = index.recipes.get(e.recipeId)!;
      expect(isSafe(r, { ...plan.productOverrides, ...e.overrides }, settings, index.products)).toBe(true);
    }
  });
});

describe("Генератор меню и пересчёт после замены блюда", () => {
  const index = new CatalogIndex(buildDemoCatalog());

  it("составляет меню на 7 дней с завтраком, обедом и ужином", () => {
    const plan = generatePlan({ ...DEFAULT_SETTINGS, budget: 20000 }, index, { seed: 1 });
    expect(plan.days).toHaveLength(7);
    for (const d of plan.days) {
      expect(d.entries.map((e) => e.mealType)).toEqual(["breakfast", "lunch", "dinner"]);
      expect(new Set(d.entries.map((e) => e.recipeId)).size).toBe(3);
    }
  });

  it("укладывается в разумный бюджет за счёт подбора блюд", () => {
    const settings = { ...DEFAULT_SETTINGS, budget: 5000, mode: "economy" as const };
    const plan = generatePlan(settings, index, { seed: 7 });
    expect(planPurchaseCost(plan, index)).toBeLessThanOrEqual(5000);
  });

  it("при замене блюда корзина пересчитывается", () => {
    const plan = generatePlan({ ...DEFAULT_SETTINGS, days: 3, budget: 20000 }, index, { seed: 3 });
    const before = computeNeeds(plan, index.recipes);
    const entry = plan.days[0].entries[1];
    const next = replaceEntry(plan, entry.id, index, { seed: 3 })!;
    const newEntry = next.days[0].entries[1];
    expect(newEntry.recipeId).not.toBe(entry.recipeId);
    const after = computeNeeds(next, index.recipes);

    // Потребность изменилась ровно на разницу ингредиентов старого и нового блюда.
    const oldR = index.recipes.get(entry.recipeId)!;
    const newR = index.recipes.get(newEntry.recipeId)!;
    const delta = new Map<string, number>();
    oldR.ingredients.forEach((i) => delta.set(i.productId, (delta.get(i.productId) ?? 0) - i.amount * entry.servings));
    newR.ingredients.forEach((i) => delta.set(i.productId, (delta.get(i.productId) ?? 0) + i.amount * newEntry.servings));
    for (const [pid, d] of delta) {
      const a = before.find((n) => n.productId === pid)?.amount ?? 0;
      const b = after.find((n) => n.productId === pid)?.amount ?? 0;
      expect(b - a).toBeCloseTo(d, 5);
    }
  });

  it("замена продукта во всём меню убирает его из корзины", () => {
    const plan: MenuPlan = {
      id: "p",
      createdAt: "",
      warnings: [],
      settings: { ...DEFAULT_SETTINGS, days: 1 },
      days: [{ index: 0, entries: [{ id: "e1", recipeId: "turkey_bulgur", mealType: "lunch", servings: 2 }] }],
    };
    const replaced = applyProductSubstitution(plan, "turkey_fillet", "chicken_fillet");
    const needs = computeNeeds(replaced, index.recipes);
    expect(needs.find((n) => n.productId === "turkey_fillet")).toBeUndefined();
    expect(needs.find((n) => n.productId === "chicken_fillet")?.amount).toBe(260);
  });

  it("фактическая сумма покупки никогда не меньше стоимости использованного", () => {
    const plan = generatePlan({ ...DEFAULT_SETTINGS, budget: 20000 }, index, { seed: 11 });
    const t = basketTotals(buildBasket(index, computeNeeds(plan, index.recipes), { storeIds: DEFAULT_SETTINGS.storeIds, strategy: "single" }));
    expect(t.purchaseCost).toBeGreaterThanOrEqual(t.usedCost);
    expect(t.unavailableCount).toBe(0);
  });
});
