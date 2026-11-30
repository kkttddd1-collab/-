import type { CatalogIndex } from "@/domain/pricing";
import type { PantryItem, Unit } from "@/domain/types";

export const isFreeItem = (p: PantryItem) => p.productId.startsWith("free_");

/** Название и единица продукта «дома»: из каталога либо введённые вручную. */
export function pantryInfo(p: PantryItem, index: CatalogIndex): { name: string; unit: Unit } | null {
  if (isFreeItem(p)) return p.name && p.unit ? { name: p.name, unit: p.unit } : null;
  const prod = index.products.get(p.productId);
  return prod ? { name: prod.name, unit: prod.unit } : null;
}

export function freeId(name: string, unit: Unit): string {
  const slug = name.trim().toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 50);
  return `free_${slug}_${unit}`;
}
