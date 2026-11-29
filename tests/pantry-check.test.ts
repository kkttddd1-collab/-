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
