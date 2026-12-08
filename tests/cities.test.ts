import { describe, expect, it } from "vitest";
import { buildDemoCatalog } from "@/data/catalog";
import { CATALOG_PRICES } from "@/data/catalog-prices";
import { CITIES, cityById, DEFAULT_CITY_ID, isKnownCity } from "@/data/cities";
import cityList from "@/data/cities.json";
import { CITY_PRICE_DATA } from "@/data/city-prices";
import { CITY_PRICE_DATES, CITY_STORE_IDS } from "@/data/city-prices/meta";
import { PACKAGES } from "@/data/products";
import { DEMO_PRICE_PROFILE, STORES, storesOfCity } from "@/data/stores";
import { reconcileStores } from "@/domain/city-stores";
import { cityPrices, DemoPriceProvider, systemPricesFor } from "@/services/price-providers";

describe("Города", () => {
  it("список городов: уникальные id, Воронеж по умолчанию присутствует", () => {
    const ids = (cityList as { id: string }[]).map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(isKnownCity(DEFAULT_CITY_ID)).toBe(true);
    expect(CITIES.length).toBeGreaterThanOrEqual(1);
    expect(cityById("нет-такого").id).toBe(DEFAULT_CITY_ID);
    expect(isKnownCity(undefined)).toBe(false);
  });

  it("в приложении только города, по которым есть цены; файлы данных и мета совпадают", () => {
    expect(Object.keys(CITY_PRICE_DATA).sort()).toEqual(Object.keys(CITY_PRICE_DATES).sort());
    expect(CITIES.map((c) => c.id).sort()).toEqual(Object.keys(CITY_PRICE_DATA).sort());
    for (const [id, d] of Object.entries(CITY_PRICE_DATA)) {
      expect(CITY_PRICE_DATES[id], id).toBe(d.date);
      expect(CITY_STORE_IDS[id].sort(), id).toEqual(Object.keys(d.factors).sort());
    }
  });
});

for (const city of CITIES) {
  describe(`Цены: ${city.name}`, () => {
    const data = CITY_PRICE_DATA[city.id];
    const catalog = buildDemoCatalog(city.id);

    it("дата корректна, цен достаточно, магазинов не меньше двух", () => {
      expect(data.date).toMatch(/^20\d\d-\d\d-\d\d$/);
      expect(Number.isNaN(Date.parse(data.date))).toBe(false);
      expect(data.prices.length).toBeGreaterThan(150);
      expect(Object.keys(data.factors).length).toBeGreaterThanOrEqual(2);
    });

    it("каждая цена относится к существующим упаковке и магазину города, без дублей, цена правдоподобна (1/3–3× от базовой)", () => {
      const seen = new Set<string>();
      for (const [storeId, packageId, price] of data.prices) {
        const pkg = PACKAGES.find((k) => k.id === packageId);
        expect(pkg, packageId).toBeTruthy();
        expect(catalog.stores.some((s) => s.id === storeId), storeId).toBe(true);
        expect(price, `${storeId} ${packageId}`).toBeGreaterThan(0);
        const ratio = price / pkg!.basePrice;
        expect(ratio, `${storeId} ${packageId}: ${price} vs ${pkg!.basePrice}`).toBeGreaterThanOrEqual(1 / 3);
        expect(ratio, `${storeId} ${packageId}: ${price} vs ${pkg!.basePrice}`).toBeLessThanOrEqual(3);
        const key = `${storeId}|${packageId}`;
        expect(seen.has(key), key).toBe(false);
        seen.add(key);
      }
    });

    it("в каталоге города только его магазины; у каждого цены на все упаковки, из них реальных не меньше 8", () => {
      expect(catalog.stores.map((s) => s.id).sort()).toEqual(Object.keys(data.factors).sort());
      for (const s of catalog.stores) {
        const prices = catalog.prices.filter((p) => p.storeId === s.id);
        const missing = new Set(DEMO_PRICE_PROFILE[s.id]?.missing ?? []);
        const real = (pk: string) => data.prices.some(([st, id]) => st === s.id && id === pk) || (city.id === "vrn" && CATALOG_PRICES.some((c) => c.storeId === s.id && c.packageId === pk));
        const expected = PACKAGES.filter((p) => !missing.has(p.productId) || real(p.id));
        expect(prices.length, s.id).toBe(expected.length);
        expect(prices.filter((p) => p.source === "catalog").length, s.id).toBeGreaterThanOrEqual(8);
        expect(new Set(prices.map((p) => p.packageId)).size, `${s.id}: дубли`).toBe(prices.length);
      }
    });

    it("реальные цены перекрывают демо и помечены датой города", () => {
      for (const [storeId, packageId, price] of data.prices) {
        const found = catalog.prices.filter((x) => x.storeId === storeId && x.packageId === packageId);
        expect(found).toHaveLength(1);
        expect(found[0]).toMatchObject({ price, source: "catalog", updatedAt: data.date });
      }
    });
  });
}

describe("Цены по городам: слои", () => {
  it("цены из каталогов акций (30.11) действуют только в Воронеже", () => {
    const p = CATALOG_PRICES[0];
    const inVrn = systemPricesFor(p.storeId, "vrn").find((x) => x.packageId === p.packageId);
    expect(inVrn).toBeTruthy();
    for (const c of CITIES.filter((c) => c.id !== "vrn")) {
      const other = systemPricesFor(p.storeId, c.id).find((x) => x.packageId === p.packageId);
      expect(other?.updatedAt, c.id).not.toBe("2026-11-30");
    }
  });

  it("демо-цены следуют уровню цен города: коэффициент сети берётся из реальных цен", () => {
    const demo = new DemoPriceProvider();
    for (const c of CITIES) {
      const [store, factor] = Object.entries(CITY_PRICE_DATA[c.id].factors)[0];
      const price = demo.pricesFor(store, c.id).find((x) => PACKAGES.some((k) => k.id === x.packageId && k.basePrice > 100));
      expect(price?.price, `${c.id} ${store}`).toBeGreaterThan(0);
      expect(factor, `${c.id} ${store}`).toBeGreaterThan(0.5);
      expect(factor, `${c.id} ${store}`).toBeLessThan(2);
    }
  });

  it("cityPrices(город) не содержит магазинов других городов", () => {
    for (const c of CITIES) {
      const ids = new Set(storesOfCity(c.id).map((s) => s.id));
      expect(ids.size).toBeGreaterThanOrEqual(2);
      for (const p of cityPrices(c.id)) expect(ids.has(p.storeId)).toBe(true);
    }
  });

  it("все магазины из данных городов описаны в STORES", () => {
    for (const ids of Object.values(CITY_STORE_IDS)) for (const id of ids) expect(STORES.some((s) => s.id === id), id).toBe(true);
  });
});

describe("Смена города и выбранные магазины", () => {
  it("всё на месте — ничего не меняем", () => {
    expect(reconcileStores(["magnit", "chizhik"], undefined, ["pyaterochka", "magnit", "chizhik"])).toBeNull();
  });
  it("убирает магазины, которых нет в городе", () => {
    expect(reconcileStores(["magnit", "chizhik", "bristol"], undefined, ["pyaterochka", "magnit", "chizhik"])).toEqual({ storeIds: ["magnit", "chizhik"], priorityStoreId: undefined });
  });
  it("если ничего не осталось — основные сети города", () => {
    expect(reconcileStores(["bristol"], "bristol", ["lenta", "magnit", "pyaterochka"])).toEqual({ storeIds: ["pyaterochka", "magnit"], priorityStoreId: undefined });
  });
  it("если основных сетей нет — первые магазины города", () => {
    expect(reconcileStores(["x"], undefined, ["lenta", "ashan", "metro", "okey"])?.storeIds).toEqual(["lenta", "ashan", "metro"]);
  });
  it("пустой каталог магазинов — ничего не меняем (иначе бесконечный цикл правок)", () => {
    expect(reconcileStores([], undefined, [])).toBeNull();
    expect(reconcileStores(["magnit"], "magnit", [])).toBeNull();
  });
  it("приоритетный магазин вне города сбрасывается", () => {
    expect(reconcileStores(["magnit"], "bristol", ["magnit"])).toEqual({ storeIds: ["magnit"], priorityStoreId: undefined });
  });
});
