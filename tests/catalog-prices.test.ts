import { describe, expect, it } from "vitest";
import { buildDemoCatalog } from "@/data/catalog";
import { CATALOG_PRICES } from "@/data/catalog-prices";
import { PACKAGES } from "@/data/products";
import { DemoPriceProvider } from "@/services/price-providers";

const catalog = buildDemoCatalog();
const demo = new DemoPriceProvider();

describe("Реальные цены из каталогов", () => {
  it("каждая цена относится к существующей упаковке и магазину", () => {
    for (const p of CATALOG_PRICES) {
      expect(PACKAGES.some((k) => k.id === p.packageId), p.packageId).toBe(true);
      expect(catalog.stores.some((s) => s.id === p.storeId), p.storeId).toBe(true);
      expect(p.price, p.packageId).toBeGreaterThan(0);
    }
  });
  it("реальные цены заменяют демо-цены для той же упаковки и помечены источником «catalog»", () => {
    for (const p of CATALOG_PRICES) {
      const found = catalog.prices.filter((x) => x.storeId === p.storeId && x.packageId === p.packageId);
      expect(found, `${p.storeId} ${p.packageId}`).toHaveLength(1);
      expect(found[0]).toMatchObject({ price: p.price, source: "catalog", updatedAt: "2026-11-30" });
    }
  });
  it("остальные продукты сохраняют демо-цены", () => {
    const real = new Set(CATALOG_PRICES.map((p) => `${p.storeId}|${p.packageId}`));
    const other = catalog.prices.filter((p) => !real.has(`${p.storeId}|${p.packageId}`));
    expect(other.length).toBeGreaterThan(200);
    expect(other.every((p) => p.source === "demo")).toBe(true);
  });
  it("пересчёт на нашу фасовку правдоподобен: цена в пределах 0,4–2,5× от демо-цены", () => {
    for (const p of CATALOG_PRICES) {
      const base = demo.pricesFor(p.storeId).find((x) => x.packageId === p.packageId) ?? PACKAGES.filter((k) => k.id === p.packageId).map((k) => ({ price: k.basePrice }))[0];
      const ratio = p.price / base.price;
      expect(ratio, `${p.packageId}: ${p.price} vs ${base.price}`).toBeGreaterThan(0.4);
      expect(ratio, `${p.packageId}: ${p.price} vs ${base.price}`).toBeLessThan(2.5);
    }
  });
});
