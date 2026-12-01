import "server-only";
import { prisma } from "./db";

/** IP клиента (на Vercel заголовок выставляет платформа). */
export function clientIp(headers: Headers): string {
  return headers.get("x-real-ip")?.trim() || headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

/**
 * Ограничение частоты с хранением в базе (на Vercel память между запросами не общая).
 * Возвращает false, если лимит `limit` запросов за `windowSec` секунд по ключу исчерпан.
 * Одна атомарная операция — гонка параллельных запросов не даёт обойти лимит.
 */
export async function rateLimit(key: string, limit: number, windowSec: number): Promise<boolean> {
  try {
    const rows = await prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO "RateLimit" ("key", "count", "resetAt")
      VALUES (${key}, 1, now() + (${windowSec} * interval '1 second'))
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "RateLimit"."resetAt" < now() THEN 1 ELSE "RateLimit"."count" + 1 END,
        "resetAt" = CASE WHEN "RateLimit"."resetAt" < now() THEN now() + (${windowSec} * interval '1 second') ELSE "RateLimit"."resetAt" END
      RETURNING "count"`;
    // изредка убираем просроченные записи
    if (Math.random() < 0.01) void prisma.rateLimit.deleteMany({ where: { resetAt: { lt: new Date() } } }).catch(() => {});
    return (rows[0]?.count ?? 1) <= limit;
  } catch (e) {
    // Сбой базы не должен ронять вход, но и пускать без счёта нельзя бесконечно — разрешаем и пишем в журнал.
    console.error("rateLimit", e);
    return true;
  }
}
