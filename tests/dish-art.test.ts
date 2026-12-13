import { describe, expect, it } from "vitest";
import { RECIPES } from "@/data/recipes";
import { dishColors, dishKind, soupBase, type DishKind } from "@/lib/dish-logic";

describe("Иллюстрации блюд", () => {
  const kind = (name: string) => dishKind({ id: "x", name });
  it("тип посуды определяется по названию", () => {
    const cases: [string, DishKind][] = [
      ["Борщ", "soup"], ["Салат «Греческий» с брынзой", "salad"], ["Спагетти болоньезе", "pasta"], ["Омлет на молоке", "eggs"],
      ["Блины на молоке", "stack"], ["Гренки в яйце", "sandwich"], ["Творожная запеканка", "bake"], ["Овощное рагу", "stew"],
      ["Овсяная каша на молоке с бананом", "bowl"], ["Зелёный смузи со шпинатом и киви", "drink"], ["Яблоко с грецкими орехами", "fruit"], ["Свиные отбивные с овощным салатом", "plate"], ["Тёплый салат со шпинатом и яйцом", "salad"],
    ];
    for (const [name, k] of cases) expect(kind(name), name).toBe(k);
  });
  it("у каждого блюда каталога есть тип и цвета", () => {
    for (const r of RECIPES) {
      expect(dishKind(r), r.id).toBeTruthy();
      expect(dishColors(r).length, r.id).toBeGreaterThan(0);
    }
  });
  it("цвета зависят от состава: борщ получает цвет свёклы, лосось — розовый", () => {
    expect(dishColors({ id: "b", name: "Борщ", ingredients: [{ productId: "beet", amount: 80 }, { productId: "potato", amount: 40 }] })[0][0]).toBe("#a32a5c");
    expect(dishColors({ id: "s", name: "Лосось", ingredients: [{ productId: "salmon", amount: 130 }] })[0][0]).toBe("#ff9a7a");
  });
  it("бульон борща красят по свёкле, а не по говядине", () => {
    const borscht = RECIPES.find((r) => r.id === "borscht")!;
    expect(soupBase(borscht)[0]).toBe("#a32a5c");
  });
  it("блюдо без известных продуктов всё равно получает цвета", () => {
    expect(dishColors({ id: "z", name: "Что-то своё", ingredients: [{ productId: "unknown", amount: 10 }] }).length).toBeGreaterThan(0);
  });
});

describe("вид блюд мировой кухни", () => {
  it.each([
    ["Рамен с курицей и яйцом", "soup"],
    ["Ленивая лазанья из лаваша с фаршем", "bake"],
    ["Гуакамоле с овощными палочками", "bowl"],
    ["Тост с хумусом и огурцом", "sandwich"],
    ["Тако с говяжьим фаршем", "sandwich"],
    ["Тайский зелёный карри с курицей", "stew"],
    ["Ризотто с грибами и пармезаном", "pasta"],
    ["Кислые щи с квашеной капустой", "soup"],
    ["Уха из лосося с пшеном", "soup"],
    ["Окрошка на кефире с ветчиной", "soup"],
    ["Винегрет", "salad"],
    ["Смузи-боул с бананом", "bowl"],
    ["Картофельные драники со сметаной", "stack"],
    ["Жаркое по-домашнему со свининой", "stew"],
    ["Гаспачо из томатов и огурцов", "soup"],
    ["Пельмени в бульоне с зеленью", "soup"],
    ["Пельмени, запечённые со сметаной и сыром", "bake"],
    ["Рататуй", "bake"],
    ["Кальмары с овощами и рисовой лапшой", "pasta"],
  ])("%s → %s", (name, kind) => {
    expect(dishKind({ id: "x", name })).toBe(kind);
  });
});
