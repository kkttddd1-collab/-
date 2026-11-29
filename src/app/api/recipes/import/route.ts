import { NextResponse } from "next/server";
import { z } from "zod";
import { extractRecipe } from "@/lib/recipe-jsonld";
import { jsonError, readJson, zodError } from "@/server/http";
import { safeFetchHtml } from "@/server/safe-fetch";

export const dynamic = "force-dynamic";
export const maxDuration = 20;

const hits = new Map<string, number[]>();
const LIMIT = 20; // запросов в час с одного адреса

export async function POST(req: Request) {
  // Только со своей страницы: не даём использовать маршрут как открытый прокси.
  if (req.headers.get("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin") return jsonError(403, "Запрещено");
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= LIMIT) return jsonError(429, "Слишком много импортов. Попробуйте позже.");
  hits.set(ip, [...recent, now]);

  const parsed = z.object({ url: z.string().trim().url().max(2000) }).safeParse(await readJson(req));
  if (!parsed.success) return zodError(parsed.error);
  try {
    const { html, url } = await safeFetchHtml(parsed.data.url);
    const recipe = extractRecipe(html, url);
    if (!recipe) return jsonError(422, "На странице не нашлось рецепта. Попробуйте ссылку на страницу конкретного блюда.");
    return NextResponse.json(recipe);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    const known = /Допустимы|порт|адрес|ответил|не страница|перенаправлений|Пустой/.test(msg);
    return jsonError(known ? 400 : 502, known ? msg : "Не удалось открыть страницу. Проверьте ссылку.");
  }
}
