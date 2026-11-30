import { describe, expect, it } from "vitest";
import { RECIPES } from "@/data/recipes";
import { addManualToBuyList, addRecipeToBuyList, allocatedFromList, checkRecipeAgainstPantry, moveBoughtToPantry } from "@/domain/pantry-check";

const omelet = RECIPES.find((r) => r.id === "omelet")!; // яйца 2, молоко 40, масло 5 на порцию
const row = (rows: ReturnType<typeof checkRecipeAgainstPantry>, id: string) => rows.find((r) => r.productId === id)!;

describe("Сравнение рецепта с запасами", () => {
  it("считает, сколько есть и сколько докупить", () => {
    const rows = checkRecipeAgainstPantry(omelet, 3, {}, [{ productId: "eggs", amount: 4 }, { productId: "milk", amount: 500 }]);
    expect(row(rows, "eggs")).toMatchObject({ need: 6, have: 4, missing: 2 });
    expect(row(rows, "milk")).toMatchObject({ need: 120, have: 120, missing: 0 });
    expect(row(rows, "butter")).toMatchObject({ need: 15, have: 0, missing: 15 });
  });
  it("учитывает замены продуктов", () => {
    const rows = checkRecipeAgainstPantry(omelet, 1, { milk: "oat_milk" }, [{ productId: "oat_milk", amount: 100 }]);
    expect(row(rows, "oat_milk").missing).toBe(0);
    expect(rows.some((r) => r.productId === "milk")).toBe(false);
  });
});

describe("Список «Докупить»", () => {
  const rows = checkRecipeAgainstPantry(omelet, 2, {}, []);
  it("добавляет только недостающее", () => {
    const list = addRecipeToBuyList([], "omelet", "Омлет", checkRecipeAgainstPantry(omelet, 2, {}, [{ productId: "eggs", amount: 10 }]));
    expect(list.find((i) => i.productId === "eggs")?.qty ?? 0).toBe(0);
    expect(list.find((i) => i.productId === "butter")?.qty).toBe(10);
  });
  it("повторное добавление того же рецепта не удваивает", () => {
    const once = addRecipeToBuyList([], "omelet", "Омлет", rows);
    const twice = addRecipeToBuyList(once, "omelet", "Омлет", rows);
    expect(twice.find((i) => i.productId === "eggs")?.qty).toBe(4);
  });
  it("разные рецепты суммируются, а запасы делятся между ними", () => {
    const pantry = [{ productId: "eggs", amount: 4 }];
    const a = addRecipeToBuyList([], "omelet", "Омлет", checkRecipeAgainstPantry(omelet, 2, {}, pantry));
    expect(a.find((i) => i.productId === "eggs")?.qty ?? 0).toBe(0); // 4 яйца хватает на первый омлет
    const alloc = allocatedFromList(a, "other");
    const b = addRecipeToBuyList(a, "other", "Другой омлет", checkRecipeAgainstPantry(omelet, 2, {}, pantry, alloc));
    expect(b.find((i) => i.productId === "eggs")?.qty).toBe(4); // запасы уже заняты — второй омлет надо докупать
  });
  it("ручное добавление суммируется", () => {
    const list = addManualToBuyList(addManualToBuyList([], "milk", 500), "milk", 400);
    expect(list[0].qty).toBe(900);
  });
  it("купленное переезжает в запасы дома", () => {
    const list = addRecipeToBuyList([], "omelet", "Омлет", rows).map((i) => (i.productId === "eggs" ? { ...i, checked: true } : i));
    const r = moveBoughtToPantry(list, [{ productId: "eggs", amount: 1 }]);
    expect(r.moved).toBe(1);
    expect(r.pantry.find((p) => p.productId === "eggs")?.amount).toBe(5);
    expect(r.list.find((i) => i.productId === "eggs")).toBeUndefined();
    expect(r.list.length).toBe(list.length - 1);
  });
});

import { buildDemoCatalog } from "@/data/catalog";
import { DEFAULT_SETTINGS, INITIAL_SETTINGS } from "@/domain/defaults";
import { generatePlan } from "@/domain/generator";
import { isHealthy } from "@/domain/healthy";
import { CatalogIndex } from "@/domain/pricing";
import { suggestFromStock } from "@/domain/suggestions";

describe("Подбор блюд из запасов", () => {
  const index = new CatalogIndex(buildDemoCatalog());
  it("находит блюда, даже если способы готовки не выбраны", () => {
    const stock = new Map([["minced_turkey", 500], ["potato", 1000]]);
    const res = suggestFromStock(stock, INITIAL_SETTINGS, index, 2);
    expect(res.length).toBeGreaterThan(2);
    expect(res.some((r) => r.recipe.ingredients.some((i) => i.productId === "minced_turkey"))).toBe(true);
    expect(res[0].coverage).toBeGreaterThanOrEqual(res[res.length - 1].coverage);
  });
});

describe("Правильное питание", () => {
  const index = new CatalogIndex(buildDemoCatalog());
  it("в каталоге много блюд ПП, а колбасные и жирные не считаются", () => {
    const all = [...index.recipes.values()];
    expect(all.filter((r) => isHealthy(r, index.products)).length).toBeGreaterThan(50);
    expect(isHealthy(index.recipes.get("cabbage_sausages")!, index.products)).toBe(false);
    expect(isHealthy(index.recipes.get("cod_placeholder") ?? index.recipes.get("baked_cod_vegetables")!, index.products)).toBe(true);
  });
  it("сбалансированное меню состоит в основном из блюд ПП", () => {
    const plan = generatePlan({ ...DEFAULT_SETTINGS, mode: "balanced", budget: 20000, days: 7 }, index, { seed: 4 });
    const entries = plan.days.flatMap((d) => d.entries);
    const pp = entries.filter((e) => isHealthy(index.recipes.get(e.recipeId)!, index.products)).length;
    expect(pp / entries.length).toBeGreaterThan(0.6);
  });
});

import { deductFromPantry } from "@/domain/pantry-ops";
import { findTimers, formatClock } from "@/lib/timers";

describe("Списание продуктов после готовки", () => {
  it("уменьшает запасы и убирает закончившиеся позиции", () => {
    const r = deductFromPantry(
      [{ productId: "eggs", amount: 10 }, { productId: "milk", amount: 80 }, { productId: "rice", amount: 500 }],
      [{ productId: "eggs", amount: 2 }, { productId: "milk", amount: 120 }, { productId: "butter", amount: 5 }],
    );
    expect(r.pantry.find((p) => p.productId === "eggs")?.amount).toBe(8);
    expect(r.pantry.find((p) => p.productId === "milk")).toBeUndefined(); // молоко закончилось
    expect(r.pantry.find((p) => p.productId === "rice")?.amount).toBe(500);
    expect(r.deducted).toEqual([{ productId: "eggs", amount: 2 }, { productId: "milk", amount: 80 }]); // списано то, что было
  });
});

describe("Таймеры в шагах", () => {
  it("находит время в тексте шага", () => {
    expect(findTimers("Жарьте блин по 2–3 минуты с каждой стороны.")).toEqual([{ label: "2–3 минуты", seconds: 180 }]);
    expect(findTimers("Оставьте массу постоять около 5 минут")[0].seconds).toBe(300);
    expect(findTimers("Варите 1,5 часа, затем 20 мин.").map((t) => t.seconds)).toEqual([5400, 1200]);
    expect(findTimers("Добавьте соль и перемешайте.")).toEqual([]);
  });
  it("не принимает граммы и штуки за время", () => {
    expect(findTimers("Возьмите 200 г муки и 2 яйца, 3 ст. л. сахара")).toEqual([]);
  });
  it("форматирует часы", () => {
    expect(formatClock(65)).toBe("1:05");
    expect(formatClock(3725)).toBe("1:02:05");
  });
});
