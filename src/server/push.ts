import "server-only";
import * as webpush from "web-push";
import { prisma } from "./db";

/** Адреса служб, через которые браузеры доставляют push. Любой другой адрес подписки отклоняем (защита от SSRF). */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^web\.push\.apple\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/];
export function isAllowedPushEndpoint(endpoint: string): boolean {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && !u.port && PUSH_HOSTS.some((re) => re.test(u.hostname));
  } catch {
    return false;
  }
}

type Topic = "expiring" | "menu" | "test";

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
export interface PushResult {
  sent: number;
  devices: number;
  errors: string[];
}

export async function sendPush(userIds: string[], topic: Topic, payload: { title: string; body: string; url?: string }): Promise<number> {
  return (await sendPushDetailed(userIds, topic, payload)).sent;
}

export async function sendPushDetailed(userIds: string[], topic: Topic, payload: { title: string; body: string; url?: string }): Promise<PushResult> {
  const res: PushResult = { sent: 0, devices: 0, errors: [] };
  if (!setup() || !userIds.length) return res;
  const subs = await prisma.pushSubscription.findMany({ where: { userId: { in: userIds } } });
  res.devices = subs.length;
  const sent = { n: 0 };
  await Promise.all(
    subs.map(async (s) => {
      const topics = (s.topics ?? {}) as Partial<Record<Topic, boolean>>;
      if (topics[topic] === false) return;
      if (!isAllowedPushEndpoint(s.endpoint)) return;
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ ...payload, tag: topic }), { TTL: 60 * 60 * 12 });
        sent.n++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        res.errors.push(`${code ?? "?"}: ${String((e as { body?: string }).body ?? (e as Error).message).slice(0, 160)}`);
        if (code === 404 || code === 410) await prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
      }
    }),
  );
  res.sent = sent.n;
  return res;
}
