import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { extractRecipe } from "@/lib/recipe-jsonld";
import { jsonError, readJson, zodError } from "@/server/http";
import { crossSite } from "@/server/origin";
import { clientIp, rateLimit } from "@/server/rate-limit";
import { safeFetchHtml } from "@/server/safe-fetch";

export const dynamic = "force-dynamic";
export const maxDuration = 20;

export async function POST(req: Request) {
  // Только со своей страницы и только для вошедших: не даём использовать маршрут как открытый прокси.
  if (crossSite(req) || (req.headers.get("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin")) return jsonError(403, "Запрещено");
  const userId = (await auth())?.user?.id;
  if (!userId) return jsonError(401, "Чтобы импортировать рецепт, войдите в аккаунт");
  if (!(await rateLimit(`import:${userId}`, 30, 3600)) || !(await rateLimit(`import-ip:${clientIp(req.headers)}`, 60, 3600))) return jsonError(429, "Слишком много импортов. Попробуйте позже.");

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
