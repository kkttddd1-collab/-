import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { dumpList, dumpRows } from "@/server/dump";
import { isAdminEmail } from "@/server/stats";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * ВРЕМЕННО, для переноса базы на другой сервер. Только владелец (ADMIN_EMAILS); для остальных страницы «нет».
 * ?list=1 — таблицы и число строк; ?table=X&offset=N&limit=M — порция строк.
 */
export async function GET(req: Request) {
  if (!isAdminEmail((await auth())?.user?.email)) return new NextResponse("Not found", { status: 404 });
  const q = new URL(req.url).searchParams;
  const headers = { "Cache-Control": "no-store" };
  try {
    if (q.get("list")) return NextResponse.json({ tables: await dumpList() }, { headers });
    const table = q.get("table") ?? "";
    const rows = await dumpRows(table, Number(q.get("offset") ?? 0), Number(q.get("limit") ?? 100));
    return NextResponse.json({ rows }, { headers });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "error" }, { status: 400, headers });
  }
}
