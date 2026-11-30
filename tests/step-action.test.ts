import { describe, expect, it } from "vitest";
import { detectAction, detectActions, detectTemperature, ingredientsInStep } from "@/lib/step-action";

describe("step-action", () => {
  it("определяет действие по тексту", () => {
    expect(detectAction("Нарежьте лук кубиками.")).toBe("chop");
    expect(detectAction("Обжарьте мясо на сковороде 5 минут.")).toBe("fry");
    expect(detectAction("Доведите воду до кипения и посолите.")).toBe("boil");
    expect(detectAction("Запеките в духовке при 180 °C")).toBe("bake");
    expect(detectAction("Нарежьте и обжарьте")).toBe("chop");
    expect(detectAction("Измельчите блендером")).toBe("blend");
    expect(detectAction("Подавайте горячим")).toBe("serve");
    expect(detectAction("Тушите под крышкой 20 минут")).toBe("stew");
    expect(detectAction("Всё хорошо.")).toBe("prep");
  });
  it("несколько действий идут по порядку", () => {
    expect(detectActions("Нарежьте баклажаны, сбрызните маслом, запекайте при 200 °C 15 минут.")).toEqual(["chop", "bake"]);
    expect(detectActions("Выложите сверху помидоры, чеснок и моцареллу")).toEqual(["mix"]);
  });
  it("находит температуру", () => {
    expect(detectTemperature("Разогрейте духовку до 180 °C")).toBe(180);
    expect(detectTemperature("Разогрейте духовку до 200 градусов")).toBe(200);
    expect(detectTemperature("Варите 10 минут")).toBeNull();
  });
  it("находит продукты в шаге по началу слова", () => {
    const ing = [
      { productId: "potato", name: "Картофель" },
      { productId: "carrot", name: "Морковь" },
      { productId: "onion", name: "Лук репчатый" },
    ];
    expect(ingredientsInStep("Очистите картошку и натрите морковь", ing).map((i) => i.productId)).toEqual(["potato", "carrot"]);
    expect(ingredientsInStep("Нарежьте лук", ing).map((i) => i.productId)).toEqual(["onion"]);
    expect(ingredientsInStep("Добавьте все остальные продукты", ing)).toHaveLength(3);
  });
});
