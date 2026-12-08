import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { accentLightness, appearanceVars, contrastWithWhite, DEFAULT_APPEARANCE, hslToRgb, isDefaultAppearance, isLegacyDefaultAppearance, LEGACY_DEFAULT_APPEARANCE, parseAppearance } from "@/lib/appearance";

describe("оформление сайта", () => {
  it("белый текст на кнопке читается (≥ 4,5:1) при любом оттенке акцента", () => {
    for (let h = 0; h <= 360; h += 2) {
      const c = contrastWithWhite(hslToRgb(h, 66, accentLightness(h)));
      expect(c, `оттенок ${h}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("цветной текст на бледной подложке акцента тоже читается (≥ 4,5:1)", () => {
    for (let h = 0; h <= 360; h += 2) {
      const brand = hslToRgb(h, 66, accentLightness(h));
      const soft = hslToRgb(h, 45, 92);
      const lin = (c: number) => ((c / 255) <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
      const L = ([r, g, b]: number[]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
      const ratio = (L(soft) + 0.05) / (L(brand) + 0.05);
      expect(ratio, `оттенок ${h}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("стандартное оформление распознаётся, а любое изменение — нет", () => {
    expect(isDefaultAppearance(DEFAULT_APPEARANCE)).toBe(true);
    expect(isDefaultAppearance({ ...DEFAULT_APPEARANCE, h: 200 })).toBe(false);
  });

  it("плохие и чужие значения заменяются стандартными, лишние поля отбрасываются", () => {
    const a = parseAppearance({ h: 9999, bw: "толстые", rad: 20, evil: "<script>" });
    expect(a.h).toBe(DEFAULT_APPEARANCE.h);
    expect(a.bw).toBe(DEFAULT_APPEARANCE.bw);
    expect(a.rad).toBe(20);
    expect("evil" in a).toBe(false);
    expect(parseAppearance(null)).toEqual(DEFAULT_APPEARANCE);
    expect(parseAppearance("текст")).toEqual(DEFAULT_APPEARANCE);
  });

  it("фон следует за акцентом, пока включена связь, и живёт отдельно после выключения", () => {
    expect(appearanceVars({ ...DEFAULT_APPEARANCE, h: 152, link: true })["--bh"]).toBe("152");
    expect(appearanceVars({ ...DEFAULT_APPEARANCE, h: 152, link: false, bh: 40 })["--bh"]).toBe("40");
  });

  it("стандартное оформление даёт значения, записанные в globals.css", () => {
    const v = appearanceVars(DEFAULT_APPEARANCE);
    expect(v["--bl"]).toBe("95.5%");
    expect(v["--bld"]).toBe("8.5%");
    expect(v["--r"]).toBe("18px");
    expect(v["--rb"]).toBe("12px");
  });

  it("стандартные значения в globals.css совпадают с DEFAULT_APPEARANCE (иначе стандартный вид разойдётся с собственным кодом)", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const root = css.slice(css.indexOf(":root {"), css.indexOf("}", css.indexOf(":root {")));
    const v = appearanceVars(DEFAULT_APPEARANCE);
    for (const k of ["--h", "--l", "--bh", "--bs", "--bl", "--bld", "--bw", "--bacc", "--sd", "--sb", "--rp", "--r", "--rb"]) {
      const m = root.match(new RegExp(`${k}:\\s*([^;]+);`));
      expect(m, k).not.toBeNull();
      expect(m![1].trim(), k).toBe(v[k]);
    }
  });

  it("прежнее стандартное оформление распознаётся и переводится на новое, а выбранное самим человеком нет", () => {
    expect(isLegacyDefaultAppearance(LEGACY_DEFAULT_APPEARANCE)).toBe(true);
    expect(isLegacyDefaultAppearance(DEFAULT_APPEARANCE)).toBe(false);
    expect(isLegacyDefaultAppearance({ ...LEGACY_DEFAULT_APPEARANCE, h: 200 })).toBe(false);
    // «Свекольный» из нового окна: тот же оттенок, но фон отдельный, так что это сознательный выбор.
    expect(isLegacyDefaultAppearance({ ...DEFAULT_APPEARANCE, h: 342 })).toBe(false);
    expect(isLegacyDefaultAppearance({})).toBe(false);
    expect(isLegacyDefaultAppearance(null)).toBe(false);
  });
});
