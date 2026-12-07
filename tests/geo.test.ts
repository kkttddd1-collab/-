import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/geo/route";

const ask = async (city?: string) => (await (await GET(new Request("http://x/api/geo", { headers: city === undefined ? {} : { "x-vercel-ip-city": city } }))).json()) as { cityId: string | null };

describe("Подсказка города по IP", () => {
  it("узнаёт город по английскому и русскому названию (в том числе в процентной кодировке)", async () => {
    expect((await ask("Voronezh")).cityId).toBe("vrn");
    expect((await ask(encodeURIComponent("Воронеж"))).cityId).toBe("vrn");
    expect((await ask("voronezh")).cityId).toBe("vrn");
  });
  it("неизвестный город, пустой или битый заголовок — null", async () => {
    expect((await ask("Paris")).cityId).toBeNull();
    expect((await ask("")).cityId).toBeNull();
    expect((await ask()).cityId).toBeNull();
    expect((await ask("%E0%A4%A")).cityId).toBeNull();
  });
});
