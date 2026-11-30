import { describe, expect, it } from "vitest";
import photos from "@/data/photos.json";
import { PHOTO_QUERIES } from "@/data/photo-queries";
import { RECIPES } from "@/data/recipes";

type Photo = { url: string; author: string; license: string; page: string };
const P = photos as Record<string, Photo>;

describe("Фотографии блюд", () => {
  it("у каждого рецепта есть поисковый запрос", () => {
    for (const r of RECIPES) expect(PHOTO_QUERIES[r.id], r.id).toBeTruthy();
  });
  it("у каждого блюда есть фото с автором, лицензией и страницей-источником", () => {
    const missing = RECIPES.filter((r) => !P[r.id]).map((r) => r.id);
    expect(missing, `без фото: ${missing.join(", ")}`).toEqual([]);
    for (const r of RECIPES) {
      const p = P[r.id];
      expect(p.url, r.id).toMatch(/^https:\/\/(upload|thumb)\.wikimedia\.org\//);
      expect(p.page, r.id).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(p.author.length, r.id).toBeGreaterThan(0);
      expect(p.license.length, r.id).toBeGreaterThan(0);
    }
  });
});
