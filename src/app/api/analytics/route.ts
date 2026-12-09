import { NextResponse } from "next/server";
import { parseCounterId } from "@/lib/analytics";

export const dynamic = "force-dynamic";

/** Номер счётчика Яндекс Метрики (YM_COUNTER_ID). Не задан — аналитики и баннера cookie на сайте нет. */
export function GET() {
  const id = parseCounterId(process.env.YM_COUNTER_ID);
  return NextResponse.json({ id }, { headers: { "Cache-Control": "no-store" } });
}
