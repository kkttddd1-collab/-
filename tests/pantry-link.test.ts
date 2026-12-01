import { describe, expect, it } from "vitest";
import { PRODUCTS } from "@/data/products";
import { matchProduct } from "@/domain/ingredient-parse";
import { exactMatch, groupOf, guessGroup, linkCandidates, linkFree, suggestLink } from "@/domain/pantry-link";
import type { PantryItem } from "@/domain/types";

const free = (name: string, amount: number, unit: "g" | "ml" | "pcs", extra: Partial<PantryItem> = {}): PantryItem => ({ productId: `free_${name}_${unit}`, name, unit, amount, ...extra });

describe("поиск продукта в каталоге", () => {
  it("точные названия находятся", () => {
    for (const [n, id] of [["Свёкла", "beet"], ["свекла", "beet"], ["Капуста белокочанная", "cabbage"], ["Картофель", "potato"], ["Морковь", "carrot"], ["Лук репчатый", "onion"], ["Говядина для тушения", "beef"], ["Сметана 15%", "sour_cream"], ["Чеснок", "garlic"], ["Масло подсолнечное", "sunflower_oil"]] as const) {
      expect(exactMatch(n, PRODUCTS)?.id, n).toBe(id);
    }
  });
  it("«Батончик мюсли» и «Голубцы» не принимаются за хлеб и рыбу", () => {
    expect(matchProduct("Батончик без сахара мюсли", PRODUCTS).productId).not.toBe("bread");
    expect(suggestLink("Голубцы замороженные", PRODUCTS)).toBeNull();
    expect(suggestLink("Батончик без сахара мюсли", PRODUCTS)?.product.id).not.toBe("sugar");
    expect(suggestLink("Замороженные блинчики", PRODUCTS)?.product.id).not.toBe("pollock");
  });
  it("неточное совпадение даёт «похоже»", () => {
    const s = suggestLink("Яйца", PRODUCTS);
    expect(s?.product.id).toBe("eggs");
  });
  it("неоднозначное название не считается точным", () => {
    expect(exactMatch("Творог", PRODUCTS)).toBeNull();
  });
});

describe("привязка своих продуктов", () => {
  it("находит кандидатов и помечает несовпадение единиц", () => {
    const pantry = [free("Свёкла", 500, "g"), free("Яйца", 3, "pcs"), free("Голубцы замороженные", 10, "pcs"), free("Сметана 15%", 200, "pcs")];
    const c = linkCandidates(pantry, PRODUCTS);
    expect(c.map((x) => x.name).sort()).toEqual(["Свёкла", "Сметана 15%", "Яйца"]);
    expect(c.find((x) => x.name === "Свёкла")?.kind).toBe("exact");
    expect(c.find((x) => x.name === "Сметана 15%")?.unitMismatch).toBe(true);
  });
  it("складывает с имеющимся и берёт ранний срок", () => {
    const beet = PRODUCTS.find((p) => p.id === "beet")!;
    const pantry: PantryItem[] = [{ productId: "beet", amount: 200, expiresAt: "2026-12-20" }, free("Свёкла", 500, "g", { expiresAt: "2026-12-10" })];
    const r = linkFree(pantry, "free_Свёкла_g", beet)!;
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ productId: "beet", amount: 700, expiresAt: "2026-12-10" });
  });
  it("с разными единицами не привязывает", () => {
    const sc = PRODUCTS.find((p) => p.id === "sour_cream")!;
    expect(linkFree([free("Сметана 15%", 200, "pcs")], "free_Сметана 15%_pcs", sc)).toBeNull();
  });
});

describe("группы", () => {
  it("угадывает группу по названию", () => {
    expect(guessGroup("Голубцы замороженные", PRODUCTS)).toBe("frozen");
    expect(guessGroup("Вареные яйца", PRODUCTS)).toBe("ready");
    expect(guessGroup("Готовое филе грудки", PRODUCTS)).toBe("ready");
    expect(guessGroup("Батончик без сахара мюсли", PRODUCTS)).toBe("other");
    expect(guessGroup("Свёкла", PRODUCTS)).toBe("vegetables");
    expect(guessGroup("что-то непонятное", PRODUCTS)).toBe("other");
  });
  it("выбранная группа важнее предположения", () => {
    const map = new Map(PRODUCTS.map((p) => [p.id, p]));
    expect(groupOf(free("Вареные яйца", 3, "pcs", { category: "eggs" }), map, PRODUCTS)).toBe("eggs");
    expect(groupOf({ productId: "beet", amount: 1 }, map, PRODUCTS)).toBe("vegetables");
  });
});
