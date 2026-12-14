import type { PlannerSettings, Product, Recipe } from "./types";
import { totalTimeMin } from "@/lib/recipe-time";

export type RejectReason =
  | { kind: "allergy"; productId: string }
  | { kind: "excluded"; productId: string }
  | { kind: "diet"; rule: keyof PlannerSettings["diet"]; productId?: string }
  | { kind: "method" }
  | { kind: "equipment" }
  | { kind: "time" }
  | { kind: "unknownProduct"; productId: string };

export interface RecipeCheck {
  allowed: boolean;
  /** Автоматические замены, которые делают блюдо допустимым. */
  overrides: Record<string, string>;
  reasons: RejectReason[];
}

export const LOW_FAT_LIMIT = 18; // г жира на порцию
export const LOW_CARB_LIMIT = 30; // г углеводов на порцию

export function normalizeText(s: string): string {
  return s.toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}

/** Совпадение текстового исключения с названием продукта («креветки» ↔ «Креветки варёно-мороженые»). */
export function matchesText(product: Product, term: string): boolean {
  const t = normalizeText(term);
  if (t.length < 2) return false;
  const name = normalizeText(product.name);
  if (name.includes(t)) return true;
  const stem = t.length > 5 ? t.slice(0, -2) : t.length > 3 ? t.slice(0, -1) : t;
  return name.split(" ").some((w) => w.startsWith(stem));
}

/** Продукт под запретом из-за аллергии. Аллергии — высший приоритет, их нельзя «перебить» любимыми продуктами. */
export function isAllergenic(product: Product, s: Pick<PlannerSettings, "allergens" | "customAllergies">): boolean {
  if (product.allergens.some((a) => s.allergens.includes(a))) return true;
  return s.customAllergies.some((t) => matchesText(product, t));
}

export function isExcluded(product: Product, s: Pick<PlannerSettings, "preferences" | "customExcludes">): boolean {
  if (s.preferences[product.id] === "exclude") return true;
  return s.customExcludes.some((t) => matchesText(product, t));
}

export function dietViolation(product: Product, d: PlannerSettings["diet"]): keyof PlannerSettings["diet"] | null {
  const t = product.tags;
  if (d.vegetarian && (t.includes("meat") || t.includes("poultry") || t.includes("fish") || t.includes("seafood")))
    return "vegetarian";
  if (d.lactoseFree && t.includes("lactose")) return "lactoseFree";
  if (d.glutenFree && t.includes("gluten")) return "glutenFree";
  if (d.noSugar && t.includes("sugar")) return "noSugar";
  return null;
}

/** Причина, по которой продукт нельзя использовать, или null. */
export function productBlock(product: Product, s: PlannerSettings): RejectReason | null {
  if (isAllergenic(product, s)) return { kind: "allergy", productId: product.id };
  if (isExcluded(product, s)) return { kind: "excluded", productId: product.id };
  const d = dietViolation(product, s.diet);
  if (d) return { kind: "diet", rule: d, productId: product.id };
  return null;
}

export function checkRecipe(recipe: Recipe, s: PlannerSettings, products: Map<string, Product>): RecipeCheck {
  const reasons: RejectReason[] = [];
  const overrides: Record<string, string> = {};

  for (const ing of recipe.ingredients) {
    const p = products.get(ing.productId);
    if (!p) {
      reasons.push({ kind: "unknownProduct", productId: ing.productId });
      continue;
    }
    const block = productBlock(p, s);
    if (!block) continue;
    // Пытаемся заменить продукт подходящим аналогом.
    const sub = (p.substitutes ?? [])
      .map((id) => products.get(id))
      .find((alt) => alt && !productBlock(alt, s) && !recipe.ingredients.some((i) => i.productId === alt.id));
    if (sub) overrides[p.id] = sub.id;
    else reasons.push(block);
  }

  if (s.diet.lowFat && recipe.fat > LOW_FAT_LIMIT) reasons.push({ kind: "diet", rule: "lowFat" });
  if (s.diet.lowCarb && recipe.carbs > LOW_CARB_LIMIT) reasons.push({ kind: "diet", rule: "lowCarb" });
  // Пустой список способов = «не ограничивать» (при составлении меню сайт требует выбрать способы отдельно).
  if (s.methods.length > 0 && !recipe.methods.some((m) => s.methods.includes(m))) reasons.push({ kind: "method" });
  if ((recipe.equipment ?? []).some((e) => !s.equipment.includes(e))) reasons.push({ kind: "equipment" });
  if (s.maxTime !== null && totalTimeMin(recipe) > s.maxTime) reasons.push({ kind: "time" });

  return { allowed: reasons.length === 0, overrides, reasons };
}

/** Финальная проверка безопасности: в блюде с учётом замен нет аллергенов и исключённых продуктов. */
export function isSafe(
  recipe: Recipe,
  overrides: Record<string, string>,
  s: PlannerSettings,
  products: Map<string, Product>,
): boolean {
  return recipe.ingredients.every((ing) => {
    const p = products.get(overrides[ing.productId] ?? ing.productId);
    return p ? !productBlock(p, s) : false;
  });
}

export const reasonText = (r: RejectReason, products: Map<string, Product>): string => {
  const name = "productId" in r && r.productId ? products.get(r.productId)?.name ?? r.productId : "";
  switch (r.kind) {
    case "allergy":
      return `аллерген: ${name}`;
    case "excluded":
      return `исключённый продукт: ${name}`;
    case "diet":
      return (
        {
          vegetarian: "не вегетарианское",
          lactoseFree: "содержит лактозу",
          glutenFree: "содержит глютен",
          noSugar: "содержит сахар",
          lowFat: "слишком жирное",
          lowCarb: "много углеводов",
        }[r.rule] + (name ? ` (${name})` : "")
      );
    case "method":
      return "нет подходящего способа приготовления";
    case "equipment":
      return "нужна недоступная техника";
    case "time":
      return "готовится дольше выбранного времени";
    case "unknownProduct":
      return `неизвестный продукт ${r.productId}`;
  }
};
