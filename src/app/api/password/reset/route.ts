import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { resetPasswordSchema } from "@/lib/schemas";
import { prisma } from "@/server/db";
import { jsonError, readJson, zodError } from "@/server/http";
import { crossSite } from "@/server/origin";
import { findValidReset } from "@/server/password-reset";
import { clientIp, rateLimit } from "@/server/rate-limit";

/** Задаёт новый пароль по одноразовой ссылке. После этого все прежние входы (на других устройствах) перестают действовать. */
export async function POST(req: Request) {
  if (crossSite(req)) return jsonError(403, "Запрещено");
  if (!(await rateLimit(`reset:ip:${clientIp(req.headers)}`, 20, 3600))) return jsonError(429, "Слишком много попыток. Попробуйте позже.");
  const parsed = resetPasswordSchema.safeParse(await readJson(req));
  if (!parsed.success) return zodError(parsed.error);
  const reset = await findValidReset(parsed.data.token);
  if (!reset) return jsonError(400, "Ссылка недействительна или устарела. Запросите новую.");
  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  // Ссылка гасится условным обновлением: при двух одновременных запросах пароль сменит только один.
  const used = await prisma.passwordReset.updateMany({ where: { id: reset.id, usedAt: null }, data: { usedAt: new Date() } });
  if (used.count !== 1) return jsonError(400, "Ссылка уже использована. Запросите новую.");
  await prisma.$transaction([
    prisma.user.update({ where: { id: reset.userId }, data: { passwordHash, passwordChangedAt: new Date() } }),
    prisma.passwordReset.deleteMany({ where: { userId: reset.userId, usedAt: null } }),
  ]);
  return NextResponse.json({ ok: true });
}
