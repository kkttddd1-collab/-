import { describe, expect, it } from "vitest";
import { parseConsent, parseCounterId, reachGoal } from "@/lib/analytics";

describe("Согласие на аналитику", () => {
  it("понимает только два сохранённых значения", () => {
    expect(parseConsent("all")).toBe("all");
    expect(parseConsent("necessary")).toBe("necessary");
    expect(parseConsent("yes")).toBeNull();
    expect(parseConsent("")).toBeNull();
    expect(parseConsent(null)).toBeNull();
    expect(parseConsent(undefined)).toBeNull();
  });

  it("номер счётчика — только цифры нужной длины", () => {
    expect(parseCounterId("12345678")).toBe(12345678);
    expect(parseCounterId(" 987654 ")).toBe(987654);
    expect(parseCounterId(12345678)).toBe(12345678);
    for (const bad of ["", "abc", "123", "12345678901234", "1234; alert(1)", "1e8", null, undefined, {}]) expect(parseCounterId(bad)).toBeNull();
  });

  it("цель без загруженного счётчика ничего не делает и не падает", () => {
    expect(() => reachGoal("register")).not.toThrow();
  });
});
