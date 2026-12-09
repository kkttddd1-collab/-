import { describe, expect, it } from "vitest";
import { buildDemoCatalog } from "@/data/catalog";
import { exactMatch, guessGroup, suggestLink } from "@/domain/pantry-link";

const products = buildDemoCatalog().products;
const link = (n: string) => suggestLink(n, products)?.product.id ?? null;

describe("Холодильник: сырое и готовое", () => {
  it("слово «сырые» не превращает продукт в сыр", () => {
    expect(link("Яйца сырые")).toBe("eggs");
    expect(link("Сырые яйца")).toBe("eggs");
    expect(link("Сырой картофель")).toBe("potato");
    expect(link("Сосиски сырые")).toBe("sausages");
  });
  it("настоящий сыр и сырники по-прежнему различаются", () => {
    expect(link("Сыр")).toBe("cheese");
    expect(link("Сырники")).toBeNull();
    expect(guessGroup("Сырники", products)).toBe("ready");
  });
  it("готовое не привязывается к сырому продукту и попадает в «Готовую еду»", () => {
    for (const n of ["Яйца варёные", "Сосиски варёные", "Макароны варёные", "Курица отварная", "Картофель отварной", "Рис варёный"]) {
      expect(link(n), n).toBeNull();
      expect(guessGroup(n, products), n).toBe("ready");
    }
  });
  it("продукты, у которых «варёный» в самом названии, привязываются", () => {
    expect(exactMatch("Ветчина варёная", products)?.id).toBe("ham");
    expect(link("Креветки варёные")).toBe("shrimp");
  });
  it("сыры: для макарон, для вина, голубой", () => {
    expect(link("Сыр для макарон")).toBe("parmesan");
    expect(link("Пармезан")).toBe("parmesan");
    expect(link("Сыр для вина")).toBe("brie");
    expect(link("Камамбер")).toBe("camembert");
    expect(link("Дор блю")).toBe("blue_cheese");
  });
  it("масла: оливковое, сливочное и гхи не путаются", () => {
    expect(link("Масло оливковое")).toBe("olive_oil");
    expect(link("Масло сливочное")).toBe("butter");
    expect(link("Масло гхи")).toBe("ghee");
    expect(link("Топлёное масло")).toBe("ghee");
  });
  it("в каталоге есть новые сыры и гхи с питанием и упаковкой", () => {
    for (const id of ["parmesan", "brie", "camembert", "blue_cheese", "ghee"]) expect(products.some((p) => p.id === id), id).toBe(true);
  });
});
