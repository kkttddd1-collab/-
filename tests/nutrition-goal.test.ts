import { describe, expect, it } from "vitest";
import { buildDemoCatalog } from "@/data/catalog";
import { DEFAULT_SETTINGS } from "@/domain/defaults";
import { generatePlan } from "@/domain/generator";
import { calcGoal, dayTotals, mealShares, portionFor } from "@/domain/nutrition-goal";
import { CatalogIndex } from "@/domain/pricing";
import type { NutritionGoal, PlannerSettings } from "@/domain/types";
import { settingsSchema } from "@/lib/schemas";

const index = new CatalogIndex(buildDemoCatalog());

describe("Расчёт нормы", () => {
  it("формула Миффлина — Сан-Жеора с активностью и целью", () => {
    const r = calcGoal({ sex: "f", age: 30, heightCm: 165, weightKg: 60, activity: "light", goal: "maintain", style: "balanced" });
    expect(r.bmr).toBe(1320);
    expect(r.kcal).toBe(1820); // 1320,25 × 1,375 ≈ 1815 → округление до десятков
    expect(r.proteinG).toBe(72);
  });
  it("цель «снизить вес» уменьшает норму, «набрать» — увеличивает", () => {
    const base = { sex: "m", age: 35, heightCm: 180, weightKg: 85, activity: "moderate", style: "balanced" } as const;
    const lose = calcGoal({ ...base, goal: "lose" }).kcal;
    const keep = calcGoal({ ...base, goal: "maintain" }).kcal;
    const gain = calcGoal({ ...base, goal: "gain" }).kcal;
    expect(lose).toBeLessThan(keep);
    expect(gain).toBeGreaterThan(keep);
  });
  it("норма не опускается ниже безопасного минимума и предупреждает об этом", () => {
    const r = calcGoal({ sex: "f", age: 50, heightCm: 155, weightKg: 45, activity: "low", goal: "lose", style: "balanced" });
    expect(r.kcal).toBe(1200);
    expect(r.warnings.join(" ")).toMatch(/врач/);
  });
  it("высокобелковый стиль даёт больше белка", () => {
    const b = { sex: "f", age: 30, heightCm: 165, weightKg: 60, activity: "light", goal: "maintain" } as const;
    expect(calcGoal({ ...b, style: "highProtein" }).proteinG).toBeGreaterThan(calcGoal({ ...b, style: "balanced" }).proteinG);
  });
  it("размер порции подстраивается под норму и ограничен", () => {
    expect(portionFor(1500)).toBe(1);
    expect(portionFor(2250)).toBe(1.5);
    expect(portionFor(500)).toBe(0.6);
    expect(portionFor(9000)).toBe(2);
  });
  it("доли калорий по приёмам пищи в сумме дают 1", () => {
    const sh = mealShares({ breakfast: true, lunch: true, dinner: true, snack: false });
    expect(sh.breakfast + sh.lunch + sh.dinner).toBeCloseTo(1, 5);
    expect(sh.snack).toBe(0);
  });
  it("итоги дня считаются на взрослого с учётом размера порции", () => {
    expect(dayTotals([{ kcal: 300, protein: 10, fat: 5, carbs: 40 }, { kcal: 500, protein: 30, fat: 20, carbs: 30 }], 1.5)).toEqual({ kcal: 1200, protein: 60, fat: 38, carbs: 105 });
  });
});

describe("Стиль питания влияет на подбор блюд", () => {
  const goal = (style: NutritionGoal["style"]): NutritionGoal => ({ sex: "f", age: 30, heightCm: 165, weightKg: 60, activity: "light", goal: "maintain", style, kcal: 1820, proteinG: 90 });
  const run = (style: NutritionGoal["style"]) => {
    const s: PlannerSettings = { ...DEFAULT_SETTINGS, mode: "balanced", budget: 30000, days: 14, adultPortion: 1.2, nutrition: goal(style) };
    const plan = generatePlan(s, index, { seed: 5 });
    const rs = plan.days.flatMap((d) => d.entries.map((e) => index.recipes.get(e.recipeId)!));
    const kcal = rs.reduce((a, r) => a + r.kcal, 0);
    return { carbShare: rs.reduce((a, r) => a + r.carbs * 4, 0) / kcal, protein: rs.reduce((a, r) => a + r.protein, 0) / rs.length };
  };
  it("низкоуглеводный стиль даёт меньшую долю углеводов, чем сбалансированный", () => {
    expect(run("lowCarb").carbShare).toBeLessThan(run("balanced").carbShare);
  });
  it("высокобелковый стиль даёт больше белка в блюде, чем сбалансированный", () => {
    expect(run("highProtein").protein).toBeGreaterThan(run("balanced").protein);
  });
  it("настройки с целью проходят валидацию", () => {
    const r = settingsSchema.safeParse({ ...DEFAULT_SETTINGS, nutrition: goal("balanced") });
    expect(r.success).toBe(true);
    expect(settingsSchema.safeParse({ ...DEFAULT_SETTINGS, nutrition: { ...goal("balanced"), age: 3 } }).success).toBe(false);
  });
});
