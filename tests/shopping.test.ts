import { describe, expect, it } from "vitest";
import { buildDemoCatalog } from "@/data/catalog";
import { DEFAULT_SETTINGS } from "@/domain/defaults";
import { addEntry, moveEntry, removeEntry, setServings } from "@/domain/plan-ops";
import { CatalogIndex } from "@/domain/pricing";
import { suggestFromStock } from "@/domain/suggestions";
import type { MenuPlan } from "@/domain/types";
import { computeBasketView } from "@/lib/basket-view";
import { settingsSchema } from "@/lib/schemas";
import { EMPTY_SHOPPING } from "@/store/app-store";

const index = new CatalogIndex(buildDemoCatalog());

const basePlan = (): MenuPlan => ({
  id: "p",
  createdAt: "",
  warnings: [],
  settings: { ...DEFAULT_SETTINGS, days: 3, storeIds: ["pyaterochka"], shoppingStrategy: "single" },
  days: [
    { index: 0, entries: [{ id: "a", recipeId: "buckwheat_chicken_mushrooms", mealType: "lunch", servings: 2 }] },
    { index: 1, entries: [{ id: "b", recipeId: "omelet", mealType: "breakfast", servings: 2 }] },
    { index: 2, entries: [] },
  ],
});

const need = (plan: MenuPlan, pid: string, shopping = EMPTY_SHOPPING, pantry = []) =>
  computeBasketView(index, plan, pantry, shopping).items.find((i) => i.productId === pid);

describe("Операции с меню", () => {
  it("перенос блюда между днями не меняет общую потребность", () => {
    const p = basePlan();
    const moved = moveEntry(p, "a", 2, "dinner");
    expect(moved.days[0].entries).toHaveLength(0);
    expect(moved.days[2].entries[0]).toMatchObject({ id: "a", mealType: "dinner" });
    expect(need(moved, "chicken_fillet")?.need).toBe(need(p, "chicken_fillet")?.need);
  });

  it("удаление блюда убирает его продукты из корзины", () => {
    const p = removeEntry(basePlan(), "a");
    expect(need(p, "chicken_fillet")).toBeUndefined();
    expect(need(p, "eggs")?.need).toBe(4);
  });

  it("изменение порций пересчитывает количество", () => {
    const p = setServings(basePlan(), "b", 3);
    expect(need(p, "eggs")?.need).toBe(6);
  });

  it("добавление блюда объединяет одинаковые ингредиенты", () => {
    const p = addEntry(basePlan(), 2, "omelet", "breakfast", 2);
    expect(need(p, "eggs")?.need).toBe(8);
    expect(need(p, "eggs")?.picks[0].count).toBe(1); // 8 яиц — один десяток
  });
});

describe("Правки списка покупок", () => {
  it("ручное количество пересчитывает упаковки и стоимость", () => {
    const p = basePlan();
    const before = need(p, "eggs")!;
    const after = need(p, "eggs", { ...EMPTY_SHOPPING, overrides: { eggs: { qty: 15 } } })!;
    expect(after.toBuy).toBe(15);
    expect(after.picks[0].count).toBe(2);
    expect(after.purchaseCost).toBe(before.purchaseCost * 2);
  });

  it("удалённая позиция не входит в итог", () => {
    const p = basePlan();
    const full = computeBasketView(index, p, [], EMPTY_SHOPPING).totals.grandTotal;
    const eggs = need(p, "eggs")!.purchaseCost;
    const without = computeBasketView(index, p, [], { ...EMPTY_SHOPPING, overrides: { eggs: { removed: true } } }).totals.grandTotal;
    expect(without).toBeCloseTo(full - eggs, 2);
  });

  it("ручные позиции и отметки «куплено» учитываются в итогах", () => {
    const p = basePlan();
    const sh = {
      overrides: {},
      checked: { m1: true },
      manual: [{ id: "m1", name: "Чай", quantity: "1 уп.", price: 150, storeId: null, category: "other" as const }],
    };
    const v = computeBasketView(index, p, [], sh);
    expect(v.totals.manualCost).toBe(150);
    expect(v.totals.boughtCost).toBe(150);
    expect(v.totals.grandTotal).toBeCloseTo(v.totals.purchaseCost + 150, 2);
  });

  it("смена магазина у позиции", () => {
    const p = { ...basePlan(), settings: { ...basePlan().settings, storeIds: ["pyaterochka", "chizhik"] } };
    const item = need(p, "eggs", { ...EMPTY_SHOPPING, overrides: { eggs: { storeId: "chizhik" } } })!;
    expect(item.storeId).toBe("chizhik");
  });

  it("домашние запасы уменьшают покупку", () => {
    const item = computeBasketView(index, basePlan(), [{ productId: "eggs", amount: 3 }], EMPTY_SHOPPING).items.find((i) => i.productId === "eggs")!;
    expect(item.fromPantry).toBe(3);
    expect(item.toBuy).toBe(1);
  });
});

describe("Подсказки из запасов", () => {
  it("предлагает омлет, если дома есть яйца, молоко и масло", () => {
    const stock = new Map([
      ["eggs", 10],
      ["milk", 900],
      ["butter", 180],
    ]);
    const s = suggestFromStock(stock, DEFAULT_SETTINGS, index, 2);
    expect(s[0].recipe.id).toBe("omelet");
    expect(s[0].coverage).toBe(1);
  });

  it("не предлагает блюда с аллергенами", () => {
    const stock = new Map([
      ["eggs", 10],
      ["milk", 900],
      ["butter", 180],
    ]);
    const s = suggestFromStock(stock, { ...DEFAULT_SETTINGS, allergens: ["eggs"] }, index, 2);
    expect(s.some((x) => x.recipe.ingredients.some((i) => i.productId === "eggs"))).toBe(false);
  });
});

describe("Валидация настроек", () => {
  it("отклоняет пустой бюджет, отсутствие людей и магазинов", () => {
    const r = settingsSchema.safeParse({ ...DEFAULT_SETTINGS, budget: 0, adults: 0, children: 0, storeIds: [] });
    expect(r.success).toBe(false);
    const paths = r.success ? [] : r.error.issues.map((i) => i.path[0]);
    expect(paths).toContain("budget");
    expect(paths).toContain("storeIds");
  });

  it("настройки по умолчанию валидны", () => {
    expect(settingsSchema.safeParse(DEFAULT_SETTINGS).success).toBe(true);
  });
});
