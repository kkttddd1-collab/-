import { describe, expect, it } from "vitest";
import { matchesQuery, searchKey } from "@/lib/search-text";
import { recipeTimeLabel, totalTimeMin, waitLabel } from "@/lib/recipe-time";

describe("поиск", () => {
  it("«е» находит «ё» и наоборот", () => {
    expect(matchesQuery("Свёкла отварная", "свекла")).toBe(true);
    expect(matchesQuery("Свекольник", "свёкла")).toBe(false);
    expect(matchesQuery("Ёжики из фарша", "ежики")).toBe(true);
  });
  it("несколько слов в любом порядке", () => {
    expect(matchesQuery(["Запеканка", "Курица", "Картофель"], "картофель курица")).toBe(true);
    expect(matchesQuery(["Запеканка", "Курица"], "курица рыба")).toBe(false);
  });
  it("пустой запрос подходит всем, знаки и регистр не мешают", () => {
    expect(matchesQuery("Борщ", "  ")).toBe(true);
    expect(matchesQuery("Плов (с бараниной)", "ПЛОВ,")).toBe(true);
    expect(searchKey("  Щи — «Суточные»! ")).toBe("щи суточные");
  });
});

describe("время рецепта", () => {
  it("подписи ожидания", () => {
    expect(waitLabel(30)).toBe("30 мин");
    expect(waitLabel(60)).toBe("1 ч");
    expect(waitLabel(90)).toBe("1,5 ч");
    expect(waitLabel(480)).toBe("ночь");
  });
  it("время с ожиданием и без", () => {
    expect(recipeTimeLabel({ timeMin: 10 })).toBe("10 мин");
    expect(recipeTimeLabel({ timeMin: 10, waitMin: 360 })).toBe("10 мин + ночь");
    expect(totalTimeMin({ timeMin: 55, waitMin: 60 })).toBe(115);
  });
});
