import { isNewVisit, shouldTouch, TOUCH_EVERY_MS, VISIT_KEEP_DAYS } from "@/domain/visits";
import { prisma } from "@/server/db";

const DAY = 24 * 60 * 60 * 1000;

/** В памяти процесса: когда пользователя трогали в последний раз. Большинство опросов до базы не доходит. */
const touched = new Map<string, number>();

/**
 * Отмечает заход пользователя: обновляет «последний заход» (не чаще раза в 5 минут) и, если пауза была больше
 * 30 минут, добавляет запись в журнал. Любая ошибка только логируется — журнал не должен ломать синхронизацию.
 */
export async function touchUser(userId: string): Promise<void> {
  const now = Date.now();
  const mem = touched.get(userId);
  if (mem !== undefined && now - mem < TOUCH_EVERY_MS) return;
  touched.set(userId, now);
  if (touched.size > 5000) for (const [k, t] of touched) if (now - t > TOUCH_EVERY_MS) touched.delete(k);
  try {
    const u = await prisma.user.findUnique({ where: { id: userId }, select: { lastSeenAt: true } });
    if (!u || !shouldTouch(u.lastSeenAt, now)) return;
    const at = new Date(now);
    if (isNewVisit(u.lastSeenAt, now)) {
      await prisma.$transaction([prisma.user.update({ where: { id: userId }, data: { lastSeenAt: at } }), prisma.visit.create({ data: { userId, at } })]);
    } else {
      await prisma.user.update({ where: { id: userId }, data: { lastSeenAt: at } });
    }
  } catch (e) {
    touched.delete(userId);
    console.error("touchUser", e instanceof Error ? e.message : "error");
  }
}

/** Удаляет записи журнала старше срока хранения. Вызывается из ежедневного cron. */
export async function pruneVisits(now = Date.now()): Promise<number> {
  const r = await prisma.visit.deleteMany({ where: { at: { lt: new Date(now - VISIT_KEEP_DAYS * DAY) } } });
  return r.count;
}
