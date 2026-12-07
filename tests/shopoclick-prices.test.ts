import { describe, expect, it } from "vitest";
import { buildDemoCatalog } from "@/data/catalog";
import { PACKAGES } from "@/data/products";
import { SHOPOCLICK_FACTORS, SHOPOCLICK_PRICES, SHOPOCLICK_PRICES_DATE } from "@/data/shopoclick-prices";

const catalog = buildDemoCatalog();

describe("Цены с vrn.shopoclick.ru", () => {
  it("их достаточно, дата корректна", () => {
    expect(SHOPOCLICK_PRICES.length).toBeGreaterThan(300);
    expect(SHOPOCLICK_PRICES_DATE).toMatch(/^2026-\d\d-\d\d$/);
    expect(Number.isNaN(Date.parse(SHOPOCLICK_PRICES_DATE))).toBe(false);
  });

  it("каждая цена относится к существующим упаковке и магазину, без дублей", () => {
    const seen = new Set<string>();
    for (const p of SHOPOCLICK_PRICES) {
      expect(PACKAGES.some((k) => k.id === p.packageId), p.packageId).toBe(true);
      expect(catalog.stores.some((s) => s.id === p.storeId), p.storeId).toBe(true);
      expect(p.price, `${p.storeId} ${p.packageId}`).toBeGreaterThan(0);
      const key = `${p.storeId}|${p.packageId}`;
      expect(seen.has(key), key).toBe(false);
      seen.add(key);
    }
  });

  it("цена правдоподобна: в пределах 1/3–3× от базовой цены каталога", () => {
    for (const p of SHOPOCLICK_PRICES) {
      const base = PACKAGES.find((k) => k.id === p.packageId)!.basePrice;
      expect(p.price / base, `${p.storeId} ${p.packageId}: ${p.price} vs ${base}`).toBeGreaterThanOrEqual(1 / 3);
      expect(p.price / base, `${p.storeId} ${p.packageId}: ${p.price} vs ${base}`).toBeLessThanOrEqual(3);
    }
  });

  it("новые сети есть в каталоге и имеют цены на все упаковки (реальные или демо по коэффициенту сети)", () => {
    for (const id of Object.keys(SHOPOCLICK_FACTORS).filter((x) => !["pyaterochka", "magnit", "chizhik"].includes(x))) {
      expect(catalog.stores.some((s) => s.id === id), id).toBe(true);
      const prices = catalog.prices.filter((p) => p.storeId === id);
      expect(prices.length, id).toBe(PACKAGES.length);
      expect(prices.filter((p) => p.source === "catalog").length, id).toBeGreaterThanOrEqual(25);
    }
  });
});
