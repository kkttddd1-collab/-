import { describe, expect, it } from "vitest";
import { buildDemoCatalog } from "@/data/catalog";
import { NUTRITION } from "@/data/nutrition";
import { RECIPES } from "@/data/recipes";
import { MEAL_ORDER } from "@/domain/generator";

const catalog = buildDemoCatalog();
const productIds = new Set(catalog.products.map((p) => p.id));

describe("Целостность каталога", () => {
  it("идентификаторы рецептов и продуктов уникальны", () => {
    expect(new Set(RECIPES.map((r) => r.id)).size).toBe(RECIPES.length);
    expect(productIds.size).toBe(catalog.products.length);
  });
  it("все ингредиенты рецептов существуют в каталоге и имеют количество", () => {
    for (const r of RECIPES)
      for (const i of r.ingredients) {
        expect(productIds.has(i.productId), `${r.id}: ${i.productId}`).toBe(true);
        expect(i.amount, `${r.id}: ${i.productId}`).toBeGreaterThan(0);
      }
  });
  it("у каждого продукта есть упаковка, цена хотя бы в одном магазине и питательная ценность", () => {
    for (const p of catalog.products) {
      const pkgs = catalog.packages.filter((k) => k.productId === p.id);
      expect(pkgs.length, p.id).toBeGreaterThan(0);
      expect(catalog.prices.some((pr) => pkgs.some((k) => k.id === pr.packageId)), `цена ${p.id}`).toBe(true);
      expect(NUTRITION[p.id], `КБЖУ ${p.id}`).toBeDefined();
    }
  });
  it("у каждого рецепта есть шаги, время, КБЖУ и приём пищи", () => {
    for (const r of RECIPES) {
      expect(r.steps.length, r.id).toBeGreaterThan(0);
      expect(r.timeMin, r.id).toBeGreaterThan(0);
      expect(r.kcal, r.id).toBeGreaterThan(30);
      expect(r.mealTypes.length, r.id).toBeGreaterThan(0);
      expect(r.mealTypes.every((m) => MEAL_ORDER.includes(m)), r.id).toBe(true);
      expect(r.steps.every((s) => s.length <= 900), r.id).toBe(true);
    }
  });
  it("для каждого приёма пищи достаточно блюд для двух недель без повторов", () => {
    for (const m of ["breakfast", "lunch", "dinner"] as const) expect(RECIPES.filter((r) => r.mealTypes.includes(m)).length, m).toBeGreaterThanOrEqual(14);
    expect(RECIPES.length).toBeGreaterThanOrEqual(120);
  });
  it("каталог не превышает 1500 рецептов, названия не повторяются", () => {
    expect(RECIPES.length).toBeLessThanOrEqual(1500);
    const names = RECIPES.map((r) => r.name.trim().toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });
  it("калорийность порции правдоподобна для своего приёма пищи", () => {
    for (const r of RECIPES) {
      expect(r.kcal, `${r.id}: ${r.kcal}`).toBeLessThanOrEqual(900);
      if (r.mealTypes.every((m) => m === "snack")) expect(r.kcal, r.id).toBeLessThanOrEqual(450);
    }
  });
});
