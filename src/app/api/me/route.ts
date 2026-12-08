import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { userDataSchema } from "@/lib/schemas";
import { prisma } from "@/server/db";
import { jsonError, readJson, zodError } from "@/server/http";
import { crossSite } from "@/server/origin";
import { loadUserData, saveUserData } from "@/server/user-repo";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return jsonError(401, "Нужно войти в аккаунт");
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, name: true } });
  if (!user) return jsonError(401, "Аккаунт не найден");
  const [data, hasProfile] = await Promise.all([loadUserData(userId), prisma.profile.count({ where: { userId } })]);
  return NextResponse.json({ user, data, isNew: hasProfile === 0 });
}

export async function PUT(req: Request) {
  if (crossSite(req)) return jsonError(403, "Запрещено");
  const userId = (await auth())?.user?.id;
  if (!userId) return jsonError(401, "Нужно войти в аккаунт");
  const raw = await readJson(req);
  if (JSON.stringify(raw ?? "").length > 2_500_000) return jsonError(413, "Слишком много данных");
  const parsed = userDataSchema.safeParse(raw);
  if (!parsed.success) return zodError(parsed.error);
  try {
    await saveUserData(userId, parsed.data);
    // Старая вкладка сохраняет всё целиком: поднимаем версию, чтобы остальные устройства подтянули изменения.
    await prisma.profile.update({ where: { userId }, data: { rev: { increment: 1 } } });
    return NextResponse.json({ ok: true, savedAt: new Date().toISOString() });
  } catch (e) {
    console.error("saveUserData", e);
    return jsonError(500, "Не удалось сохранить данные");
  }
}
