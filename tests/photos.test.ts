import { describe, expect, it } from "vitest";
import { PHOTO_QUERIES } from "@/data/photo-queries";
import { RECIPES } from "@/data/recipes";
import { PexelsError, pickPhoto, searchPhoto } from "@/services/photos/pexels";

const sample = {
  photos: [
    { width: 800, height: 1200, alt: "Vertical omelette on plate", url: "https://www.pexels.com/photo/1/", photographer: "Анна", src: { large: "https://images.pexels.com/1-large.jpg" } },
    { width: 1600, height: 900, alt: "Fluffy omelette breakfast with herbs", url: "https://www.pexels.com/photo/2/", photographer: "Ivan", src: { large: "https://images.pexels.com/2-large.jpg" } },
    { width: 1600, height: 900, alt: "Unrelated landscape", url: "https://www.pexels.com/photo/3/", photographer: "Bob", src: {} },
  ],
};

describe("Подбор фото блюд", () => {
  it("у каждого рецепта каталога есть поисковый запрос", () => {
    for (const r of RECIPES) expect(PHOTO_QUERIES[r.id], r.id).toBeTruthy();
  });
  it("выбирает горизонтальное фото, подходящее по описанию, и сохраняет автора", () => {
    expect(pickPhoto(sample, "omelette breakfast")).toEqual({ url: "https://images.pexels.com/2-large.jpg", author: "Ivan", pageUrl: "https://www.pexels.com/photo/2/" });
  });
  it("возвращает null, если фото нет", () => expect(pickPhoto({ photos: [] }, "x")).toBeNull());
  it("передаёт ключ в заголовке и сообщает об ошибках API", async () => {
    let seen: { url: string; auth: string | null } | null = null;
    const ok = (async (url: string, init?: RequestInit) => {
      seen = { url, auth: new Headers(init?.headers).get("authorization") };
      return new Response(JSON.stringify(sample), { status: 200 });
    }) as unknown as typeof fetch;
    expect((await searchPhoto("omelette breakfast", "KEY123", ok))?.author).toBe("Ivan");
    expect(seen).toMatchObject({ auth: "KEY123" });
    expect(String((seen as unknown as { url: string }).url)).toContain("query=omelette%20breakfast");
    const denied = (async () => new Response("no", { status: 401 })) as unknown as typeof fetch;
    await expect(searchPhoto("x", "bad", denied)).rejects.toBeInstanceOf(PexelsError);
  });
});
