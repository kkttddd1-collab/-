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

import { normalizeSteps } from "@/lib/recipe-jsonld";

describe("Ложки и длинные шаги", () => {
  it("разные написания ложек", () => {
    for (const [line, qty] of [["Масло растительное - 1 чайн.л.", 5], ["Сахар - 2 ч. л.", 10], ["Мука - 1 ст. л.", 15], ["Мёд — 2 столовые ложки", 30], ["Соль - 1 чайная ложка", 5]] as const)
      expect(parseIngredientLine(line).qty, line).toBe(qty);
  });
  it("режет длинный абзац и ограничивает число шагов", () => {
    const long = Array.from({ length: 60 }, (_, i) => `Шаг номер ${i} выполняется аккуратно и не спеша.`).join(" ");
    const out = normalizeSteps([long]);
    expect(out.every((s) => s.length <= 900)).toBe(true);
    expect(out.length).toBeGreaterThan(1);
    expect(normalizeSteps(Array.from({ length: 50 }, () => "Шаг."))).toHaveLength(30);
  });
});

import { condenseSteps } from "@/lib/steps-clean";

describe("Очистка шагов", () => {
  const raw = [
    'Разогрейте сковороду на небольшом огне, добавьте масло. Вылейте тесто и вилкой аккуратно разровняйте блин по всей поверхности. Жарьте блин по 2–3 минуты с каждой стороны. Блин может получиться чуть плотнее, не пересушивайте его при жарке. " href="//static.1000.menu/img/content-v2/60/a2/28998/ovsyanoblin_6_max.jpg" title="" class="step-img foto_gallery noprint"> Разложите колечки банана на одну сторону.',
    "С помощью вилки накройте одну сторону другой, сложив блин пополам. Шаг 7. Как подать овсяноблин с бананом? Подавайте блин горячим. Секреты шеф-повара Средиземноморская цитрусовая нотка: вместо мёда сбрызните горячий блин соком апельсина.",
    "Греческий вариант с йогуртом: подайте блин с ложкой йогурта. 🍀 Для снижения калорийности → готовьте на сухой сковороде.",
  ];
  const out = condenseSteps(raw);
  it("убирает ссылки и обрывки разметки", () => {
    const all = out.join(" ");
    expect(all).not.toMatch(/href|static|\.jpg|class=|noprint|🍀|→/);
  });
  it("оставляет действия и отбрасывает советы и варианты", () => {
    expect(out[0]).toContain("Разогрейте сковороду");
    expect(out.join(" ")).toContain("накройте одну сторону");
    expect(out.join(" ")).not.toMatch(/Секреты|Средиземномор|Греческий|Как подать|Для снижения/);
    expect(out.every((s) => s.length <= 230)).toBe(true);
  });
  it("не оставляет рецепт пустым, если фильтр всё съел", () => {
    expect(condenseSteps(["Тесто готово."]).length).toBe(1);
  });
});


describe("Очистка шагов: пояснения и вопросы", () => {
  it("отбрасывает «Как сделать…?», общие фразы и советы, оставляя действия", () => {
    const raw = [
      "Как сделать овсяноблин с бананом? Подготовьте продукты для приготовления блина. Как понять, какой геркулес выбрать — быстрый или долгий? Смотрите на размер хлопьев и время варки на упаковке: чем мельче хлопья.",
      "Шаг 2. Измельчите хлопья блендером в муку. Добавьте яйцо и молоко, перемешайте. Шаг 3. Разогрейте сковороду и вылейте тесто. Жарьте по 2 минуты с каждой стороны.",
    ];
    const out = condenseSteps(raw);
    expect(out.join(" ")).not.toMatch(/Как сделать|Как понять|геркулес|Смотрите|Подготовьте продукты/);
    expect(out.length).toBeGreaterThanOrEqual(2);
    expect(out[0]).toContain("Измельчите хлопья");
    expect(out.join(" ")).toContain("Жарьте по 2 минуты");
  });
});

describe("Импорт: пошаговый список сайта (структура 1000.menu)", () => {
  const li = (title: string, body: string) =>
    `<li><h3 class="r-section-header">${title}</h3><a data-caption="Шаг &lt;p&gt;совет в подписи к фото&lt;/p&gt;" href="//static.example/img.jpg" class="step-img foto_gallery noprint"><img src="//static.example/1.jpg"></a><div class="instruction">${body}</div></li>`;
  const html = `<html><body><div itemscope itemtype="http://schema.org/Recipe"><h1 itemprop="name">Овсяноблин</h1>
    <ul><li itemprop="recipeIngredient">Хлопья - 4 стол.л.</li><li itemprop="recipeIngredient">Масло растительное - 1 чайн.л.</li></ul>
    <ol class="instructions" itemprop="recipeInstructions">
      ${li("Шаг 1. Как сделать овсяноблин?", '<p>Подготовьте продукты.</p> <p class="infoblock type-0">Как понять, какой выбрать?</p> <p>Смотрите на упаковку.</p>')}
      ${li("Шаг 2. Как сделать тесто?", '<p>Положите хлопья в миску. Размешайте.</p> <p class="infoblock type-2">Секрет шеф-повара</p> <p>Добавьте щепотку соды.</p>')}
      <li class="as-ad-step"><script>if(x){adsbygoogle.push({});}</script></li>
      ${li("Шаг 3. Как пожарить?", '<p>Разогрейте сковороду, вылейте тесто. <a href="/x">Подробнее по ссылке</a> Жарьте 3 минуты.</p> <p class="infoblock type-1">Замена ингредиентов</p> <p>✅ Молоко → кефир.</p>')}
      <li><a href="#">Смотреть видео приготовления</a></li>
    </ol></div></body></html>`;
  const r = extractRecipe(html, "https://site.ru/r")!;
  it("берёт шаги так, как на сайте: тот же порядок и количество", () => {
    expect(r.steps).toEqual(["Подготовьте продукты.", "Положите хлопья в миску. Размешайте.", "Разогрейте сковороду, вылейте тесто. Подробнее по ссылке Жарьте 3 минуты."]);
  });
  it("не включает советы, замены, подписи к фото, рекламу и видео", () => {
    const all = r.steps.join(" ");
    expect(all).not.toMatch(/Как понять|Смотрите|соды|кефир|adsbygoogle|видео|Как сделать|href|static/);
  });
});

import { structureSteps } from "@/lib/steps-clean";

describe("Структуризация шагов (универсальная)", () => {
  it("делит длинный абзац на короткие шаги в том же порядке", () => {
    const out = structureSteps([
      "Разогрейте сковороду на небольшом огне, добавьте масло. Вылейте тесто и вилкой аккуратно разровняйте блин по всей поверхности. Жарьте блин примерно по 2–3 минуты с каждой стороны до румяной корочки, затем осторожно переверните и доведите до готовности. Готовый блин снимите на тарелку.",
    ]);
    expect(out.length).toBeGreaterThanOrEqual(2);
    expect(out[0]).toMatch(/^Разогрейте/);
    expect(out[out.length - 1]).toMatch(/снимите на тарелку\.$/);
    expect(out.every((s) => s.length <= 260)).toBe(true);
  });
  it("разделяет нумерованный список, записанный в одну строку", () => {
    const out = structureSteps(["1. Нарежьте лук. 2) Обжарьте его 5 минут. 3. Добавьте морковь и тушите 10 минут."]);
    expect(out).toEqual(["Нарежьте лук.", "Обжарьте его 5 минут.", "Добавьте морковь и тушите 10 минут."]);
  });
  it("короткие шаги не трогает и сохраняет порядок", () => {
    expect(structureSteps(["Взбейте яйца.", "Влейте молоко."])).toEqual(["Взбейте яйца.", "Влейте молоко."]);
  });
});
