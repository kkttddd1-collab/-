import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/server/db";
import { jsonError } from "@/server/http";
import { crossSite } from "@/server/origin";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const userId = (await auth())?.user?.id;
  if (!userId) return jsonError(401, "Нужно войти в аккаунт");
  const { id } = await params;
  const plan = await prisma.menuPlan.findFirst({ where: { id, userId } });
  if (!plan) return jsonError(404, "Меню не найдено");
  return NextResponse.json(plan);
}

export async function DELETE(req: Request, { params }: Ctx) {
  if (crossSite(req)) return jsonError(403, "Запрещено");
  const userId = (await auth())?.user?.id;
  if (!userId) return jsonError(401, "Нужно войти в аккаунт");
  const { id } = await params;
  const res = await prisma.menuPlan.deleteMany({ where: { id, userId } });
  if (!res.count) return jsonError(404, "Меню не найдено");
  return NextResponse.json({ ok: true });
}
