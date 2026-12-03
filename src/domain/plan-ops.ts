import { MEAL_ORDER, newId } from "./generator";
import type { EntryCustom, MealType, MenuPlan, PlanEntry } from "./types";

const sortEntries = (entries: PlanEntry[]) =>
  [...entries].sort((a, b) => MEAL_ORDER.indexOf(a.mealType) - MEAL_ORDER.indexOf(b.mealType));

export function removeEntry(plan: MenuPlan, entryId: string): MenuPlan {
  return { ...plan, days: plan.days.map((d) => ({ ...d, entries: d.entries.filter((e) => e.id !== entryId) })) };
}

export function findEntry(plan: MenuPlan, entryId: string): { dayIndex: number; entry: PlanEntry } | null {
  for (const d of plan.days) {
    const entry = d.entries.find((e) => e.id === entryId);
    if (entry) return { dayIndex: d.index, entry };
  }
  return null;
}

/** Переносит блюдо в другой день (и при желании — в другой приём пищи). */
export function moveEntry(plan: MenuPlan, entryId: string, toDay: number, toMeal?: MealType): MenuPlan {
  const found = findEntry(plan, entryId);
  if (!found) return plan;
  const moved = { ...found.entry, mealType: toMeal ?? found.entry.mealType };
  const without = removeEntry(plan, entryId);
  return {
    ...without,
    days: without.days.map((d) => (d.index === toDay ? { ...d, entries: sortEntries([...d.entries, moved]) } : d)),
  };
}

export function setServings(plan: MenuPlan, entryId: string, servings: number): MenuPlan {
  return {
    ...plan,
    days: plan.days.map((d) => ({ ...d, entries: d.entries.map((e) => (e.id === entryId ? { ...e, servings } : e)) })),
  };
}

export function addEntry(
  plan: MenuPlan,
  dayIndex: number,
  recipeId: string,
  mealType: MealType,
  servings: number,
  overrides?: Record<string, string>,
): MenuPlan {
  const entry: PlanEntry = { id: newId(), recipeId, mealType, servings, overrides: overrides && Object.keys(overrides).length ? overrides : undefined };
  return {
    ...plan,
    days: plan.days.map((d) => (d.index === dayIndex ? { ...d, entries: sortEntries([...d.entries, entry]) } : d)),
  };
}

/** Сохраняет правки блюда в меню (пустые правки убирают их). */
export function setEntryCustom(plan: MenuPlan, entryId: string, custom: EntryCustom | undefined): MenuPlan {
  return { ...plan, days: plan.days.map((d) => ({ ...d, entries: d.entries.map((e) => (e.id === entryId ? { ...e, custom } : e)) })) };
}

/** Меняет размер порций во всём меню в `factor` раз: порции взрослого и ребёнка и число порций в каждом блюде. */
export function scalePortions(plan: MenuPlan, factor: number): MenuPlan {
  const clamp = (v: number) => Math.min(2, Math.max(0.5, Math.round(v * 10) / 10));
  const settings = { ...plan.settings, adultPortion: clamp(plan.settings.adultPortion * factor), childPortion: clamp(plan.settings.childPortion * factor) };
  const real = settings.adultPortion / plan.settings.adultPortion;
  return {
    ...plan,
    settings,
    days: plan.days.map((d) => ({ ...d, entries: d.entries.map((e) => ({ ...e, servings: Math.max(0.5, Math.ceil(e.servings * real * 2) / 2) })) })),
  };
}
