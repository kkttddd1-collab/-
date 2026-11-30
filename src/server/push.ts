import "server-only";
import * as webpush from "web-push";
import { prisma } from "./db";

type Topic = "expiring" | "menu";

let configured: boolean | null = null;
function setup(): boolean {
  if (configured !== null) return configured;
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return (configured = false);
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@example.com", pub, priv);
  return (configured = true);
}

export const pushConfigured = () => setup();

/** Отправляет уведомление всем устройствам пользователей (кроме тем, которые они отключили). Битые подписки удаляет. */
export async function sendPush(userIds: string[], topic: Topic, payload: { title: string; body: string; url?: string }): Promise<number> {
  if (!setup() || !userIds.length) return 0;
  const subs = await prisma.pushSubscription.findMany({ where: { userId: { in: userIds } } });
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      const topics = (s.topics ?? {}) as Partial<Record<Topic, boolean>>;
      if (topics[topic] === false) return;
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ ...payload, tag: topic }), { TTL: 60 * 60 * 12 });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
      }
    }),
  );
  return sent;
}
