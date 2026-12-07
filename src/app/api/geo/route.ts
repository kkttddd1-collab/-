import { NextResponse } from "next/server";
import { CITIES } from "@/data/cities";
import cityList from "@/data/cities.json";

export const dynamic = "force-dynamic";

const ALIASES: Record<string, string[]> = {
  vrn: ["voronezh"],
  msk: ["moscow"],
  spb: ["saint petersburg", "st petersburg", "st. petersburg"],
  kazan: ["kazan"],
  nn: ["nizhny novgorod", "nizhniy novgorod"],
  ros: ["rostov-on-don", "rostov on don", "rostov-na-donu"],
  krasnodar: ["krasnodar"],
  ufa: ["ufa"],
  ekb: ["yekaterinburg", "ekaterinburg"],
  perm: ["perm"],
  chel: ["chelyabinsk"],
  volgograd: ["volgograd"],
  samara: ["samara"],
  omsk: ["omsk"],
  nsk: ["novosibirsk"],
  krasnoyarsk: ["krasnoyarsk"],
  saratov: ["saratov"],
};

/**
 * Подсказка города по IP: хостинг передаёт название города в заголовке (на Vercel — x-vercel-ip-city).
 * Ничего не сохраняем и не пишем в журнал; если города нет в списке приложения — отвечаем null.
 */
export async function GET(req: Request) {
  let name = "";
  try {
    name = decodeURIComponent(req.headers.get("x-vercel-ip-city") ?? "").trim().toLowerCase();
  } catch {
    name = "";
  }
  const ru = (cityList as { id: string; name: string }[]).find((c) => c.name.toLowerCase() === name)?.id;
  const en = Object.entries(ALIASES).find(([, names]) => names.includes(name))?.[0];
  const id = ru ?? en ?? null;
  return NextResponse.json({ cityId: id && CITIES.some((c) => c.id === id) ? id : null }, { headers: { "Cache-Control": "private, no-store" } });
}
