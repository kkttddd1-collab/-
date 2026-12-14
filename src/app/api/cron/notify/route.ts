import { NextResponse } from "next/server";
import { prisma } from "@/server/db";
import { pruneVisits } from "@/server/presence";
import { sendPush } from "@/server/push";

export const dynamic = "force-dynamic";

/** Раз в день (cron на сервере, 07:00): напоминает о продуктах, срок годности которых заканчивается в ближайшие 2 дня. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const limit = new Date(Date.now() + 2 * 86400_000);
  const items = await prisma.pantryItem.findMany({
    where: { expiresAt: { not: null, lte: limit }, amount: { gt: 0 }, user: { pushSubs: { some: {} } } },
    include: { product: { select: { name: true } } },
    orderBy: { expiresAt: "asc" },
  });
  const byUser = new Map<string, { name: string; expired: boolean }[]>();
  const today = new Date().setHours(0, 0, 0, 0);
  for (const i of items) {
    const list = byUser.get(i.userId) ?? [];
    list.push({ name: i.product.name.toLowerCase(), expired: (i.expiresAt?.getTime() ?? 0) < today });
    byUser.set(i.userId, list);
  }
  let sent = 0;
  for (const [userId, list] of byUser) {
    const names = list.slice(0, 4).map((x) => x.name).join(", ") + (list.length > 4 ? ` и ещё ${list.length - 4}` : "");
    sent += await sendPush([userId], "expiring", {
      title: list.some((x) => !x.expired) ? "Скоро истекает срок годности" : "Срок годности истёк",
      body: `${names}. Приготовьте из них что-нибудь — откройте «Что приготовить».`,
      url: "/cook",
    });
  }
  // Заодно чистим журнал заходов старше срока хранения (90 дней); сбой очистки напоминания не ломает.
  const pruned = await pruneVisits().catch((e) => {
    console.error("pruneVisits", e instanceof Error ? e.message : "error");
    return 0;
  });
  return NextResponse.json({ users: byUser.size, sent, pruned });
}
