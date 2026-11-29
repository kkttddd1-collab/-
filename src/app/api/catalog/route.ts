import { NextResponse } from "next/server";
import { getSystemCatalog } from "@/server/catalog-repo";
import { jsonError } from "@/server/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const catalog = await getSystemCatalog();
    return NextResponse.json(catalog, { headers: { "Cache-Control": "public, max-age=300" } });
  } catch (e) {
    console.error("catalog", e);
    return jsonError(500, "Не удалось загрузить каталог");
  }
}
