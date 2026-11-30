import type { PantryItem } from "./types";

export interface Used {
  productId: string;
  amount: number;
}

/** Списывает использованные при готовке продукты из запасов дома. Позиции, которые закончились, удаляются. */
export function deductFromPantry(pantry: PantryItem[], used: Used[]): { pantry: PantryItem[]; deducted: Used[] } {
  const need = new Map<string, number>();
  for (const u of used) need.set(u.productId, (need.get(u.productId) ?? 0) + u.amount);
  const deducted: Used[] = [];
  const next: PantryItem[] = [];
  for (const p of pantry) {
    const n = need.get(p.productId);
    if (!n) {
      next.push(p);
      continue;
    }
    const take = Math.min(p.amount, n);
    if (take > 0) deducted.push({ productId: p.productId, amount: Math.round(take * 100) / 100 });
    const left = Math.round((p.amount - take) * 100) / 100;
    if (left > 0.001) next.push({ ...p, amount: left });
  }
  return { pantry: next, deducted };
}
