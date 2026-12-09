import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { LEGAL_VERSION } from "@/lib/legal";
import { registerSchema } from "@/lib/schemas";
import { prisma } from "@/server/db";
import { jsonError, readJson, zodError } from "@/server/http";
import { crossSite } from "@/server/origin";
import { clientIp, rateLimit } from "@/server/rate-limit";

export async function POST(req: Request) {
  if (crossSite(req)) return jsonError(403, "Запрещено");
  if (!(await rateLimit(`register:${clientIp(req.headers)}`, 10, 3600))) return jsonError(429, "Слишком много регистраций с вашего адреса. Попробуйте позже.");
  const parsed = registerSchema.safeParse(await readJson(req));
  if (!parsed.success) return zodError(parsed.error);
  const { email, password, name } = parsed.data;
  const exists = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (exists) return jsonError(409, "Пользователь с таким email уже зарегистрирован");
  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.user.create({ data: { email, name: name || null, passwordHash, consentAt: new Date(), consentVersion: LEGAL_VERSION } });
  return NextResponse.json({ ok: true }, { status: 201 });
}
