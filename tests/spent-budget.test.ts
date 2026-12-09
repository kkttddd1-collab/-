import { describe, expect, it } from "vitest";
import { buildDemoCatalog } from "@/data/catalog";
import { DEFAULT_SETTINGS } from "@/domain/defaults";
import { CatalogIndex } from "@/domain/pricing";
import type { MenuPlan } from "@/domain/types";
import { computeBasketView, SPENT_KEY, spentOf } from "@/lib/basket-view";
import { EMPTY_SHOPPING } from "@/store/app-store";

const index = new CatalogIndex(buildDemoCatalog());
const plan: MenuPlan = {
  id: "p",
  createdAt: "",
  warnings: [],
  settings: { ...DEFAULT_SETTINGS, days: 3, storeIds: ["pyaterochka"], shoppingStrategy: "single" },
  days: [
    { index: 0, entries: [{ id: "b", recipeId: "omelet", mealType: "breakfast", servings: 2 }] },
    { index: 1, entries: [] },
    { index: 2, entries: [] },
  ],
};

describe("реальные траты в бюджете", () => {
  const base = computeBasketView(index, plan, [], EMPTY_SHOPPING);
  const eggs = base.items.find((i) => i.productId === "eggs")!;

  it("без правок считается по ценам магазина и потраченное не указано", () => {
    expect(base.spent).toBeNull();
    expect(spentOf(EMPTY_SHOPPING)).toBeNull();
  });

  it("цена у позиции заменяет расчётную и пересчитывает итог и магазин", () => {
    const cheaper = Math.max(0, eggs.purchaseCost - 30);
    const v = computeBasketView(index, plan, [], { ...EMPTY_SHOPPING, overrides: { eggs: { price: cheaper } } });
    const e = v.items.find((i) => i.productId === "eggs")!;
    expect(e.purchaseCost).toBe(cheaper);
    expect(v.totals.grandTotal).toBeCloseTo(base.totals.grandTotal - 30, 2);
    expect(v.totals.leftoverValue).toBeGreaterThanOrEqual(0);
  });

  it("цена 0 допустима («досталось даром»)", () => {
    const v = computeBasketView(index, plan, [], { ...EMPTY_SHOPPING, overrides: { eggs: { price: 0 } } });
    expect(v.items.find((i) => i.productId === "eggs")!.purchaseCost).toBe(0);
  });

  it("«потратил всего» читается из служебной записи и не влияет на список", () => {
    const sh = { ...EMPTY_SHOPPING, overrides: { [SPENT_KEY]: { price: 1234.5 } } };
    expect(spentOf(sh)).toBe(1234.5);
    const v = computeBasketView(index, plan, [], sh);
    expect(v.spent).toBe(1234.5);
    expect(v.items.map((i) => i.productId)).toEqual(base.items.map((i) => i.productId));
    expect(v.totals.grandTotal).toBe(base.totals.grandTotal);
  });

  it("мусор вместо суммы игнорируется", () => {
    expect(spentOf({ overrides: { [SPENT_KEY]: { price: -5 } } })).toBeNull();
    expect(spentOf({ overrides: { [SPENT_KEY]: { price: Number.NaN } } })).toBeNull();
  });
});
