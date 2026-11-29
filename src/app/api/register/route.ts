import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { registerSchema } from "@/lib/schemas";
import { prisma } from "@/server/db";
import { jsonError, readJson, zodError } from "@/server/http";

export async function POST(req: Request) {
  const parsed = registerSchema.safeParse(await readJson(req));
  if (!parsed.success) return zodError(parsed.error);
  const { email, password, name } = parsed.data;
  const exists = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (exists) return jsonError(409, "Пользователь с таким email уже зарегистрирован");
  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.user.create({ data: { email, name: name || null, passwordHash } });
  return NextResponse.json({ ok: true }, { status: 201 });
}
