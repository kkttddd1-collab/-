// Разбор прайс-листа (CSV / таблица): название, цена, при необходимости размер упаковки.
// Чистая логика без React — проверяется тестами.
import { matchProduct } from "./ingredient-parse";
import type { PackageOption, Product, StorePrice } from "./types";

export type Row = string[];

/** Разбирает CSV: разделитель ; , или табуляция определяется автоматически, поддерживает кавычки. */
export function parseCsv(text: string): Row[] {
  const src = text.replace(/^﻿/, "");
  const first = src.split(/\r?\n/, 1)[0] ?? "";
  const counts = { ";": 0, ",": 0, "\t": 0 };
  let q = false;
  for (const ch of first) {
    if (ch === '"') q = !q;
    else if (!q && ch in counts) counts[ch as keyof typeof counts]++;
  }
  const delim = (Object.entries(counts).sort((a, b) => b[1] - a[1])[0][1] > 0 ? Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0] : ";") as string;
  const rows: Row[] = [];
  let row: string[] = [];
  let cell = "";
  q = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (q) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else q = false;
      } else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === delim) {
      row.push(cell);
      cell = "";
    }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((c) => c.trim())) rows.push(row.map((c) => c.trim()));
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row.map((c) => c.trim()));
  return rows;
}

export function parsePrice(raw: string): number | null {
  const t = raw.replace(/[₽\s\u00a0]|р(уб)?\.?$/gi, "").replace(",", ".");
  const m = t.match(/^\d+(?:\.\d+)?/);
  if (!m) return null;
  const v = Number(m[0]);
  return v > 0 && v < 1_000_000 ? v : null;
}

/** Ищет в тексте размер вида «900 мл», «1,5 кг», «10 шт» → в базовых единицах (г / мл / шт). */
export function parseSize(text: string): { size: number; unit: "g" | "ml" | "pcs" } | null {
  const m = text.toLowerCase().replace(/ё/g, "е").match(/(\d+(?:[.,]\d+)?)\s*(кг|г|гр|л|мл|шт)(?![а-я])/);
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  if (!(n > 0)) return null;
  switch (m[2]) {
    case "кг": return { size: n * 1000, unit: "g" };
    case "г": case "гр": return { size: n, unit: "g" };
    case "л": return { size: n * 1000, unit: "ml" };
    case "мл": return { size: n, unit: "ml" };
    default: return { size: n, unit: "pcs" };
  }
}

const NAME_H = /назв|наимен|товар|продукт|product|name/i;
const PRICE_H = /цен|стоим|price|руб/i;
const SIZE_H = /вес|объ[её]м|фасов|размер|упаков|мас+а|size/i;

export interface PriceRow {
  rawName: string;
  price: number;
  productId: string | null;
  productName?: string;
  /** Новая цена для упаковок продукта. */
  prices: { packageId: string; price: number; label: string }[];
  note?: string;
  /** Размер из файла/чека — нужен, чтобы пересчитать цены упаковок после правки цены. */
  sizeText?: string;
  /** Цена из чека распознана неуверенно — стоит проверить. */
  uncertain?: boolean;
}

export interface ImportResult {
  rows: PriceRow[];
  skipped: number;
}

/** Определяет колонки по заголовку (если есть), иначе 1-я — название, 2-я — цена. */
export function detectColumns(rows: Row[]): { name: number; price: number; size: number; start: number } {
  const head = rows[0] ?? [];
  let name = head.findIndex((h) => NAME_H.test(h));
  let price = head.findIndex((h) => PRICE_H.test(h));
  const size = head.findIndex((h, i) => i !== name && i !== price && SIZE_H.test(h));
  if (name >= 0 && price >= 0 && name !== price) return { name, price, size, start: 1 };
  // без заголовка: ищем колонку с числами как цену
  name = 0;
  price = head.findIndex((c, i) => i > 0 && parsePrice(c) !== null);
  return { name, price: price < 0 ? 1 : price, size: -1, start: parsePrice(head[price < 0 ? 1 : price] ?? "") === null ? 1 : 0 };
}

/** Цены упаковок продукта по одной строке прайса/чека: название, цена за указанный размер (или за упаковку/кг). */
export function buildRow(product: Product, rawName: string, price: number, sizeText: string, packagesOf: (productId: string) => PackageOption[]): PriceRow {
  const size = parseSize(`${sizeText} ${rawName}`);
  const pkgs = packagesOf(product.id);
  let note: string | undefined;
  let perUnit: number | null = null;
  if (size && size.unit === product.unit) perUnit = price / size.size;
  else if (size && size.unit !== product.unit) note = "единицы не совпадают — цена считана как за упаковку";
  const prices: PriceRow["prices"] = [];
  for (const pkg of pkgs) {
    let value: number;
    if (perUnit !== null) value = pkg.loose ? (product.unit === "pcs" ? perUnit : perUnit * 1000) : perUnit * pkg.size;
    else if (pkg.loose) value = price; // без размера: цена за кг/л/шт
    else if (pkgs.filter((p) => !p.loose).length === 1) value = price;
    else continue;
    prices.push({ packageId: pkg.id, price: Math.round(value * 100) / 100, label: pkg.loose ? "на развес" : pkg.label });
  }
  if (!prices.length) note = "не удалось сопоставить упаковку — укажите вес/объём";
  return { rawName, price, productId: product.id, productName: product.name, prices, note, sizeText };
}

export function matchPrices(rows: Row[], products: Product[], packagesOf: (productId: string) => PackageOption[]): ImportResult {
  const cols = detectColumns(rows);
  const out: PriceRow[] = [];
  let skipped = 0;
  for (const r of rows.slice(cols.start)) {
    const rawName = r[cols.name] ?? "";
    const price = parsePrice(r[cols.price] ?? "");
    if (!rawName || price === null) {
      skipped++;
      continue;
    }
    const m = matchProduct(rawName, products);
    const product = products.find((p) => p.id === m.productId);
    if (!product) {
      out.push({ rawName, price, productId: null, prices: [], sizeText: r[cols.size] ?? "" });
      continue;
    }
    out.push(buildRow(product, rawName, price, r[cols.size] ?? "", packagesOf));
  }
  return { rows: out, skipped };
}

export function toStorePrices(rows: PriceRow[], storeId: string, date: string): StorePrice[] {
  const map = new Map<string, StorePrice>();
  for (const r of rows) for (const p of r.prices) map.set(p.packageId, { storeId, packageId: p.packageId, price: p.price, source: "manual", updatedAt: date });
  return [...map.values()];
}

export const CSV_TEMPLATE = "Название;Цена;Вес/объём\nМолоко 2,5%;89;900 мл\nГречка;95;800 г\nКурица (филе);420;1 кг\nЯйца;110;10 шт\n";
