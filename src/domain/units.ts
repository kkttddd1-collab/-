import type { Unit } from "./types";

const nf = (digits: number) =>
  new Intl.NumberFormat("ru-RU", { maximumFractionDigits: digits, minimumFractionDigits: 0 });

/** Округление до разумной точности, чтобы избежать 0.30000000000000004. */
export function roundQty(value: number, unit: Unit): number {
  if (unit === "pcs") return Math.round(value * 100) / 100;
  return Math.round(value * 10) / 10;
}

export function formatQty(value: number, unit: Unit): string {
  const v = roundQty(value, unit);
  if (unit === "pcs") return `${nf(1).format(v)} шт.`;
  if (v >= 1000) return `${nf(2).format(v / 1000)} ${unit === "g" ? "кг" : "л"}`;
  return `${nf(0).format(v)} ${unit === "g" ? "г" : "мл"}`;
}

/** Единица, за которую указывается цена весового товара. */
export function priceUnitLabel(unit: Unit): string {
  return unit === "g" ? "кг" : unit === "ml" ? "л" : "шт.";
}

/** Количество единиц продукта, за которое указана цена весового товара. */
export function pricedQuantity(unit: Unit): number {
  return unit === "pcs" ? 1 : 1000;
}

export function formatMoney(value: number): string {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: Math.abs(value) < 10 ? 2 : 0,
    minimumFractionDigits: 0,
  }).format(value);
}

export function unitShort(unit: Unit): string {
  return unit === "g" ? "г" : unit === "ml" ? "мл" : "шт.";
}
