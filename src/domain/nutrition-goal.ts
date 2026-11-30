import type { MealType, NutritionGoal, Recipe } from "./types";

/** Калорийность «стандартного» дня, под который рассчитаны порции каталога (завтрак + обед + ужин). */
export const STANDARD_DAY_KCAL = 1500;

const ACTIVITY: Record<NutritionGoal["activity"], number> = { low: 1.2, light: 1.375, moderate: 1.55, high: 1.725 };
const GOAL_ADJUST: Record<NutritionGoal["goal"], number> = { lose: 0.85, maintain: 1, gain: 1.1 };
/** Белок, г на кг массы тела. */
const PROTEIN_PER_KG: Record<NutritionGoal["style"], number> = { balanced: 1.2, highProtein: 1.8, lowCarb: 1.5 };
/** Доля калорий из углеводов, к которой стремится подбор блюд. */
export const CARB_SHARE: Record<NutritionGoal["style"], number> = { balanced: 0.5, highProtein: 0.4, lowCarb: 0.25 };
const MIN_KCAL: Record<NutritionGoal["sex"], number> = { f: 1200, m: 1500 };

export type GoalInput = Pick<NutritionGoal, "sex" | "age" | "heightCm" | "weightKg" | "activity" | "goal" | "style">;

export interface GoalResult {
  bmr: number;
  kcal: number;
  proteinG: number;
  warnings: string[];
}

/** Норма калорий и белка по формуле Миффлина — Сан-Жеора с поправкой на активность и цель. Это справочная оценка, не медицинская рекомендация. */
export function calcGoal(i: GoalInput): GoalResult {
  const bmr = 10 * i.weightKg + 6.25 * i.heightCm - 5 * i.age + (i.sex === "m" ? 5 : -161);
  let kcal = bmr * ACTIVITY[i.activity] * GOAL_ADJUST[i.goal];
  const warnings: string[] = [];
  if (kcal < MIN_KCAL[i.sex]) {
    kcal = MIN_KCAL[i.sex];
    warnings.push(`Норма не опускается ниже ${MIN_KCAL[i.sex]} ккал в день: более жёсткие ограничения — только по рекомендации врача.`);
  }
  if (i.age < 18) warnings.push("Для подростков и детей нормы отличаются — подберите питание вместе с педиатром.");
  const proteinG = Math.round(i.weightKg * PROTEIN_PER_KG[i.style]);
  return { bmr: Math.round(bmr), kcal: Math.round(kcal / 10) * 10, proteinG, warnings };
}

/** Размер порции взрослого, при котором блюда каталога дают нужные калории за день. */
export function portionFor(kcal: number): number {
  return Math.min(2, Math.max(0.6, Math.round((kcal / STANDARD_DAY_KCAL) * 10) / 10));
}

const SHARE: Record<MealType, number> = { breakfast: 0.25, lunch: 0.35, dinner: 0.3, snack: 0.1 };

/** Доля дневных калорий на каждый включённый приём пищи. */
export function mealShares(meals: Record<MealType, boolean>): Record<MealType, number> {
  const on = (Object.keys(SHARE) as MealType[]).filter((m) => meals[m]);
  const total = on.reduce((s, m) => s + SHARE[m], 0) || 1;
  return Object.fromEntries((Object.keys(SHARE) as MealType[]).map((m) => [m, meals[m] ? SHARE[m] / total : 0])) as Record<MealType, number>;
}

export interface DayTotals {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

/** Что съест за день один взрослый: калорийность порции × размер порции взрослого. */
export function dayTotals(recipes: Pick<Recipe, "kcal" | "protein" | "fat" | "carbs">[], adultPortion: number): DayTotals {
  const t = { kcal: 0, protein: 0, fat: 0, carbs: 0 };
  for (const r of recipes) {
    t.kcal += r.kcal * adultPortion;
    t.protein += r.protein * adultPortion;
    t.fat += r.fat * adultPortion;
    t.carbs += r.carbs * adultPortion;
  }
  return { kcal: Math.round(t.kcal), protein: Math.round(t.protein), fat: Math.round(t.fat), carbs: Math.round(t.carbs) };
}
