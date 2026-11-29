import { scaleIngredients } from "./scaling";
import type { PantryItem, Recipe } from "./types";

export interface BuySource {
  /** Рецепт, ради которого нужен продукт ("manual" — добавлено вручную). */
  recipeId: string;
  name: string;
  /** Сколько продукта нужно этому рецепту. */
  need: number;
  /** Сколько из этого пришлось докупить (после вычета запасов дома). */
  missing: number;
}

export interface BuyItem {
  productId: string;
  /** Сколько купить всего, в единицах продукта. Можно править вручную. */
  qty: number;
  checked: boolean;
  sources: BuySource[];
}

export interface RecipeNeedRow {
  productId: string;
  need: number;
  have: number;
  missing: number;
}

/**
 * Сравнивает потребность рецепта с запасами дома.
 * `allocated` — сколько запасов уже «занято» другими рецептами из списка «Докупить»,
 * чтобы одни и те же 300 г муки не засчитывались двум блюдам сразу.
 */
export function checkRecipeAgainstPantry(
  recipe: Recipe,
  servings: number,
  overrides: Record<string, string>,
  pantry: PantryItem[],
  allocated: Map<string, number> = new Map(),
): RecipeNeedRow[] {
  const stock = new Map<string, number>();
  for (const p of pantry) stock.set(p.productId, (stock.get(p.productId) ?? 0) + p.amount);
  const merged = new Map<string, number>();
  for (const ing of scaleIngredients(recipe, servings, overrides)) merged.set(ing.productId, (merged.get(ing.productId) ?? 0) + ing.amount);
  return [...merged].map(([productId, need]) => {
    const free = Math.max(0, (stock.get(productId) ?? 0) - (allocated.get(productId) ?? 0));
    const have = Math.min(need, free);
    return { productId, need, have, missing: Math.max(0, need - have) };
  });
}

/** Сколько запасов уже занято другими рецептами в списке «Докупить». */
export function allocatedFromList(list: BuyItem[], excludeRecipeId: string): Map<string, number> {
  const m = new Map<string, number>();
  for (const item of list)
    for (const s of item.sources) {
      if (s.recipeId === excludeRecipeId || s.recipeId === "manual") continue;
      m.set(item.productId, (m.get(item.productId) ?? 0) + (s.need - s.missing));
    }
  return m;
}

/** Позиции для показа: нулевые служат только для учёта запасов. */
export const visibleBuyItems = (list: BuyItem[]) => list.filter((i) => i.qty > 0);

const round = (n: number) => Math.round(n * 100) / 100;

/** Добавляет в список недостающее для рецепта. Повторное добавление того же рецепта обновляет его вклад, а не удваивает. */
export function addRecipeToBuyList(list: BuyItem[], recipeId: string, name: string, rows: RecipeNeedRow[]): BuyItem[] {
  const next = list.map((i) => ({ ...i, sources: [...i.sources] }));
  for (const r of rows) {
    let item = next.find((i) => i.productId === r.productId);
    if (!item) {
      // Позиция с нулевым количеством нужна, чтобы запомнить, что запасы уже заняты этим рецептом.
      item = { productId: r.productId, qty: 0, checked: false, sources: [] };
      next.push(item);
    }
    const old = item.sources.find((s) => s.recipeId === recipeId);
    item.qty = Math.max(0, round(item.qty - (old?.missing ?? 0) + r.missing));
    item.sources = [...item.sources.filter((s) => s.recipeId !== recipeId), { recipeId, name, need: round(r.need), missing: round(r.missing) }];
    if (item.qty > 0) item.checked = false;
  }
  return next;
}

export function addManualToBuyList(list: BuyItem[], productId: string, qty: number): BuyItem[] {
  const item = list.find((i) => i.productId === productId);
  if (!item) return [...list, { productId, qty: round(qty), checked: false, sources: [{ recipeId: "manual", name: "вручную", need: round(qty), missing: round(qty) }] }];
  return list.map((i) =>
    i.productId !== productId
      ? i
      : { ...i, qty: round(i.qty + qty), checked: false, sources: [...i.sources.filter((s) => s.recipeId !== "manual"), { recipeId: "manual", name: "вручную", need: round((i.sources.find((s) => s.recipeId === "manual")?.need ?? 0) + qty), missing: round((i.sources.find((s) => s.recipeId === "manual")?.missing ?? 0) + qty) }] },
  );
}

/** Купленное переносится в запасы дома, остальное остаётся в списке. */
export function moveBoughtToPantry(list: BuyItem[], pantry: PantryItem[]): { list: BuyItem[]; pantry: PantryItem[]; moved: number } {
  const stock = new Map(pantry.map((p) => [p.productId, { ...p }]));
  let moved = 0;
  const rest: BuyItem[] = [];
  for (const i of list) {
    if (i.checked && i.qty > 0) {
      const cur = stock.get(i.productId);
      stock.set(i.productId, { ...cur, productId: i.productId, amount: round((cur?.amount ?? 0) + i.qty) });
      moved++;
    } else if (i.qty > 0) rest.push(i);
  }
  return { list: rest, pantry: [...stock.values()], moved };
}
