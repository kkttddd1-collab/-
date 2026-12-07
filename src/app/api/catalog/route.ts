import { NextResponse } from "next/server";
import { DEFAULT_CITY_ID, isKnownCity } from "@/data/cities";
import { getSystemCatalog } from "@/server/catalog-repo";
import { jsonError } from "@/server/http";

export const dynamic = "force-dynamic";

/** Каталог для города (?city=msk). Неизвестный или не указанный город — Воронеж. */
export async function GET(req: Request) {
  try {
    const city = new URL(req.url).searchParams.get("city");
    const catalog = await getSystemCatalog(isKnownCity(city) ? city : DEFAULT_CITY_ID);
    return NextResponse.json(catalog, { headers: { "Cache-Control": "public, max-age=300" } });
  } catch (e) {
    console.error("catalog", e);
    return jsonError(500, "Не удалось загрузить каталог");
  }
}
