import { describe, expect, it } from "vitest";
import { PRODUCTS } from "@/data/products";
import { matchProduct, parseIngredientLine, toProductUnit } from "@/domain/ingredient-parse";

describe("Разбор строк ингредиентов", () => {
  it("граммы и килограммы", () => {
    expect(parseIngredientLine("Куриное филе - 500 г")).toMatchObject({ qty: 500, unit: "g", name: "куриное филе" });
    expect(parseIngredientLine("1,5 кг картофеля")).toMatchObject({ qty: 1500, unit: "g", name: "картофеля" });
  });
  it("ложки, стаканы, штуки, дроби", () => {
    expect(parseIngredientLine("2 ст. л. муки")).toMatchObject({ qty: 30, unit: "g" });
    expect(parseIngredientLine("1 ч.л. сахара")).toMatchObject({ qty: 5, unit: "g" });
    expect(parseIngredientLine("1 стакан молока")).toMatchObject({ qty: 200, unit: "ml" });
    expect(parseIngredientLine("3 яйца")).toMatchObject({ qty: 3, unit: "pcs", name: "яйца" });
    expect(parseIngredientLine("½ л молока")).toMatchObject({ qty: 500, unit: "ml" });
    expect(parseIngredientLine("2-3 зубчика чеснока")).toMatchObject({ qty: 12.5, unit: "g" });
  });
  it("пропускает «по вкусу»", () => {
    expect(parseIngredientLine("Соль - по вкусу").skip).toBe(true);
    expect(parseIngredientLine("перец чёрный молотый").skip).toBe(true);
  });
});

describe("Сопоставление с каталогом", () => {
  const m = (s: string) => matchProduct(s, PRODUCTS).productId;
  it("находит продукты по русским названиям", () => {
    expect(m("куриное филе")).toBe("chicken_fillet");
    expect(m("картофеля")).toBe("potato");
    expect(m("томатная паста")).toBe("tomato_paste");
    expect(m("лук репчатый")).toBe("onion");
    expect(m("сливочное масло")).toBe("butter");
    expect(m("спагетти")).toBe("pasta");
  });
  it("неизвестное остаётся без совпадения", () => {
    expect(m("шафран")).toBeNull();
  });
  it("переводит штуки в граммы для овощей и граммы в штуки для яиц", () => {
    const carrot = PRODUCTS.find((p) => p.id === "carrot")!;
    const eggs = PRODUCTS.find((p) => p.id === "eggs")!;
    expect(toProductUnit(parseIngredientLine("2 моркови"), carrot)).toBe(160);
    expect(toProductUnit(parseIngredientLine("110 г яиц"), eggs)).toBe(2);
  });
});

import { extractRecipe, parseDuration, parseHumanDuration } from "@/lib/recipe-jsonld";

describe("Импорт рецепта из JSON-LD", () => {
  const html = `<html><head><script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},{"@type":"Recipe","name":"Борщ &amp; сметана","image":["https://x/y.jpg"],"totalTime":"PT1H30M","recipeYield":"4 порции","recipeIngredient":["Говядина - 400 г","Свёкла - 2 шт."],"recipeInstructions":[{"@type":"HowToStep","text":"Сварите бульон."},{"@type":"HowToStep","text":"Добавьте свёклу."}],"nutrition":{"calories":"290 ккал","proteinContent":"15 г"}}]}</script></head></html>`;
  it("достаёт рецепт из @graph", () => {
    const r = extractRecipe(html, "https://x")!;
    expect(r).toMatchObject({ name: "Борщ & сметана", timeMin: 90, servings: 4, kcal: 290, protein: 15, imageUrl: "https://x/y.jpg" });
    expect(r.ingredients).toHaveLength(2);
    expect(r.steps).toEqual(["Сварите бульон.", "Добавьте свёклу."]);
  });
  it("возвращает null, если рецепта нет", () => expect(extractRecipe("<html></html>", "u")).toBeNull());
  it("разбирает длительность", () => expect(parseDuration("PT45M")).toBe(45));
});

describe("Импорт рецепта из microdata", () => {
  const html = `<html><body><div itemscope itemtype="http://schema.org/Recipe">
    <h1 itemprop="name">Блины на молоке</h1><img itemprop="image" src="/img/b.jpg">
    <meta itemprop="totalTime" content="PT40M"><span itemprop="recipeYield">6 порций</span>
    <ul><li itemprop="recipeIngredient">Мука - 200 г</li><li itemprop="recipeIngredient">Молоко - 400 мл</li></ul>
    <div itemprop="recipeInstructions"><div itemprop="text">Смешайте.</div><div itemprop="text">Пожарьте.</div></div>
    <span itemprop="calories">180 ккал</span></div></body></html>`;
  it("разбирает рецепт без JSON-LD", () => {
    const r = extractRecipe(html, "https://site.ru/r/1")!;
    expect(r).toMatchObject({ name: "Блины на молоке", timeMin: 40, servings: 6, kcal: 180, imageUrl: "https://site.ru/img/b.jpg" });
    expect(r.ingredients).toEqual(["Мука - 200 г", "Молоко - 400 мл"]);
    expect(r.steps).toEqual(["Смешайте.", "Пожарьте."]);
  });
  it("разбирает время текстом", () => expect(parseHumanDuration("1 ч 30 мин")).toBe(90));
});
