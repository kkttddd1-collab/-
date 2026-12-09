import { describe, expect, it } from "vitest";
import { fixedGap } from "@/lib/viewport-gap";

describe("зазор для fixed-элементов", () => {
  it("зонд выше видимой области: возвращает разницу", () => {
    expect(fixedGap(852, 773, 0)).toBe(79);
  });
  it("учитывает сдвиг видимой области сверху", () => {
    expect(fixedGap(852, 773, 20)).toBe(59);
  });
  it("равны: нет зазора", () => {
    expect(fixedGap(852, 852, 0)).toBe(0);
    expect(fixedGap(852.3, 852, 0)).toBe(0);
  });
  it("нет visualViewport или мусор: нет зазора", () => {
    expect(fixedGap(852, undefined)).toBe(0);
    expect(fixedGap(852, null)).toBe(0);
    expect(fixedGap(NaN, 800)).toBe(0);
  });
  it("слишком большая разница (экранная клавиатура) не поднимает панель", () => {
    expect(fixedGap(852, 450, 0)).toBe(0);
  });
  it("видимая область больше зонда: нет зазора", () => {
    expect(fixedGap(700, 800, 0)).toBe(0);
  });
});
