import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { changePasswordSchema } from "@/lib/schemas";
import { prisma } from "@/server/db";
import { jsonError, readJson, zodError } from "@/server/http";
import { crossSite } from "@/server/origin";
import { rateLimit } from "@/server/rate-limit";

export const dynamic = "force-dynamic";

/** Смена пароля из профиля: нужен текущий пароль. Входы на других устройствах после смены перестают действовать. */
export async function POST(req: Request) {
  if (crossSite(req)) return jsonError(403, "Запрещено");
  const userId = (await auth())?.user?.id;
  if (!userId) return jsonError(401, "Нужно войти в аккаунт");
  if (!(await rateLimit(`chpw:${userId}`, 10, 15 * 60))) return jsonError(429, "Слишком много попыток. Попробуйте позже.");
  const parsed = changePasswordSchema.safeParse(await readJson(req));
  if (!parsed.success) return zodError(parsed.error);
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (!user || !(await bcrypt.compare(parsed.data.currentPassword, user.passwordHash))) return jsonError(400, "Текущий пароль указан неверно");
  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash, passwordChangedAt: new Date() } }),
    prisma.passwordReset.deleteMany({ where: { userId } }),
  ]);
  return NextResponse.json({ ok: true });
}
