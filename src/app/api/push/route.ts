import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/server/db";
import { jsonError, readJson, zodError } from "@/server/http";
import { crossSite } from "@/server/origin";
import { isAllowedPushEndpoint, pushConfigured } from "@/server/push";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = (await auth())?.user?.id;
  const configured = pushConfigured();
  const subs = userId ? await prisma.pushSubscription.findMany({ where: { userId }, select: { endpoint: true, topics: true } }) : [];
  return NextResponse.json({ configured, publicKey: configured ? process.env.VAPID_PUBLIC_KEY : null, subscriptions: subs });
}

const topics = z.object({ expiring: z.boolean(), menu: z.boolean() });
const subBody = z.object({
  subscription: z.object({ endpoint: z.string().url().max(1000).startsWith("https://"), keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }) }),
  topics,
});

export async function POST(req: Request) {
  if (crossSite(req)) return jsonError(403, "Запрещено");
  const userId = (await auth())?.user?.id;
  if (!userId) return jsonError(401, "Войдите в аккаунт, чтобы получать уведомления");
  const p = subBody.safeParse(await readJson(req));
  if (!p.success) return zodError(p.error);
  const { subscription: s, topics: t } = p.data;
  if (!isAllowedPushEndpoint(s.endpoint)) return jsonError(400, "Неподдерживаемая служба уведомлений");
  if ((await prisma.pushSubscription.count({ where: { userId } })) >= 10 && !(await prisma.pushSubscription.findUnique({ where: { endpoint: s.endpoint } }))) return jsonError(409, "Слишком много устройств");
  await prisma.pushSubscription.upsert({
    where: { endpoint: s.endpoint },
    create: { userId, endpoint: s.endpoint, p256dh: s.keys.p256dh, auth: s.keys.auth, topics: t },
    update: { userId, p256dh: s.keys.p256dh, auth: s.keys.auth, topics: t },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  if (crossSite(req)) return jsonError(403, "Запрещено");
  const userId = (await auth())?.user?.id;
  if (!userId) return jsonError(401, "Нужно войти в аккаунт");
  const b = z.object({ endpoint: z.string().max(1000) }).safeParse(await readJson(req));
  if (!b.success) return zodError(b.error);
  await prisma.pushSubscription.deleteMany({ where: { userId, endpoint: b.data.endpoint } });
  return NextResponse.json({ ok: true });
}
