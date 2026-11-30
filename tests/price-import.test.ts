import { describe, expect, it } from "vitest";
import { PRODUCTS } from "@/data/products";
import { PACKAGES } from "@/data/products";
import { matchPrices, parseCsv, parsePrice, parseSize, toStorePrices } from "@/domain/price-import";

const pk = (id: string) => PACKAGES.filter((p) => p.productId === id);

describe("price-import", () => {
  it("парсит CSV с ; и кавычками, BOM", () => {
    const rows = parseCsv('﻿Название;Цена\n"Молоко; 2,5%";89,90\n');
    expect(rows).toEqual([["Название", "Цена"], ["Молоко; 2,5%", "89,90"]]);
  });
  it("парсит цену и размер", () => {
    expect(parsePrice("1 299,50 ₽")).toBe(1299.5);
    expect(parsePrice("abc")).toBeNull();
    expect(parseSize("Молоко 900 мл")).toEqual({ size: 900, unit: "ml" });
    expect(parseSize("Крупа 1,5 кг")).toEqual({ size: 1500, unit: "g" });
  });
  it("сопоставляет и пересчитывает цену на упаковки", () => {
    const rows = parseCsv("Название;Цена;Вес\nГречка;100;1 кг\nЧто-то неизвестное;50;1 шт\nмолоко;;\n");
    const r = matchPrices(rows, PRODUCTS, pk);
    expect(r.rows).toHaveLength(2);
    expect(r.skipped).toBe(1);
    expect(r.rows[0].productId).toBeTruthy();
    expect(r.rows[0].prices.length).toBeGreaterThan(0);
    expect(r.rows[1].productId).toBeNull();
    const sp = toStorePrices(r.rows, "s1", "2026-01-01");
    expect(sp.every((p) => p.source === "manual" && p.storeId === "s1")).toBe(true);
  });
});
