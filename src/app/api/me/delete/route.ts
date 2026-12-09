import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/server/db";
import { jsonError, readJson, zodError } from "@/server/http";
import { crossSite } from "@/server/origin";
import { rateLimit } from "@/server/rate-limit";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ password: z.string().min(1, "Введите пароль").max(200) });

/**
 * Удаление аккаунта и всех данных по просьбе самого человека (152-ФЗ). Нужен текущий пароль.
 * Всё, что связано с пользователем (меню, холодильник, рецепты, подписки, журнал заходов…), удаляется каскадом.
 */
export async function POST(req: Request) {
  if (crossSite(req)) return jsonError(403, "Запрещено");
  const userId = (await auth())?.user?.id;
  if (!userId) return jsonError(401, "Нужно войти в аккаунт");
  if (!(await rateLimit(`delacc:${userId}`, 5, 15 * 60))) return jsonError(429, "Слишком много попыток. Попробуйте позже.");
  const parsed = bodySchema.safeParse(await readJson(req));
  if (!parsed.success) return zodError(parsed.error);
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, passwordHash: true } });
  if (!user) return jsonError(401, "Аккаунт не найден");
  if (!(await bcrypt.compare(parsed.data.password, user.passwordHash))) return jsonError(400, "Пароль указан неверно");
  await prisma.$transaction([
    prisma.supportMessage.deleteMany({ where: { OR: [{ userId }, { email: user.email }] } }),
    prisma.user.delete({ where: { id: userId } }),
    // семья, в которой не осталось участников, больше не нужна
    prisma.household.deleteMany({ where: { members: { none: {} } } }),
  ]);
  return NextResponse.json({ ok: true });
}
