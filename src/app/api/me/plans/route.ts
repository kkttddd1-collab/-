import { NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { storedSettingsSchema } from "@/lib/schemas";
import { prisma } from "@/server/db";
import { jsonError, readJson, zodError } from "@/server/http";
import { crossSite } from "@/server/origin";

export const dynamic = "force-dynamic";

const entry = z.object({
  id: z.string().max(120),
  recipeId: z.string().max(120),
  mealType: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  servings: z.number().min(0).max(100),
  overrides: z.record(z.string(), z.string()).optional(),
  custom: z
    .object({
      name: z.string().max(80).optional(),
      timeMin: z.number().min(0).max(1000).optional(),
      kcal: z.number().min(0).max(10000).optional(),
      protein: z.number().min(0).max(1000).optional(),
      fat: z.number().min(0).max(1000).optional(),
      carbs: z.number().min(0).max(1000).optional(),
      price: z.number().min(0).max(1_000_000).optional(),
    })
    .optional(),
});

const bodySchema = z.object({
  title: z.string().trim().min(1).max(120),
  plan: z.object({
    id: z.string().max(120),
    createdAt: z.string().max(40),
    days: z
      .array(
        z.object({
          index: z.number().int().min(0).max(30),
          entries: z.array(entry).max(20),
        }),
      )
      .min(1)
      .max(31),
    settings: storedSettingsSchema,
    productOverrides: z.record(z.string(), z.string()).optional(),
    warnings: z.array(z.string().max(500)).max(20),
  }),
  shopping: z.unknown(),
  usedCost: z.number().min(0),
  purchaseCost: z.number().min(0),
});

export async function GET() {
  const userId = (await auth())?.user?.id;
  if (!userId) return jsonError(401, "Нужно войти в аккаунт");
  const plans = await prisma.menuPlan.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      title: true,
      createdAt: true,
      days: true,
      usedCost: true,
      purchaseCost: true,
    },
  });
  return NextResponse.json({ plans });
}

const MAX_PLANS = 100;

export async function POST(req: Request) {
  if (crossSite(req)) return jsonError(403, "Запрещено");
  const userId = (await auth())?.user?.id;
  if (!userId) return jsonError(401, "Нужно войти в аккаунт");
  const raw = await readJson(req);
  if (JSON.stringify(raw ?? "").length > 500_000)
    return jsonError(413, "Слишком большой план");
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) return zodError(parsed.error);
  const { title, plan, shopping, usedCost, purchaseCost } = parsed.data;
  // Одно и то же меню сохраняем один раз (повторное сохранение обновляет запись).
  const id = `${userId}__${plan.id}`.slice(0, 190);
  const data = {
    title,
    days: plan.days.length,
    settings: plan.settings as unknown as Prisma.InputJsonValue,
    plan: plan as unknown as Prisma.InputJsonValue,
    shopping: (shopping ?? {}) as Prisma.InputJsonValue,
    usedCost,
    purchaseCost,
  };
  // Не даём одному аккаунту копить неограниченно меню: при превышении убираем самые старые.
  const total = await prisma.menuPlan.count({ where: { userId } });
  if (total >= MAX_PLANS) {
    const old = await prisma.menuPlan.findMany({
      where: { userId, NOT: { id } },
      orderBy: { createdAt: "asc" },
      take: total - MAX_PLANS + 1,
      select: { id: true },
    });
    if (old.length)
      await prisma.menuPlan.deleteMany({
        where: { userId, id: { in: old.map((o) => o.id) } },
      });
  }
  const saved = await prisma.menuPlan.upsert({
    where: { id },
    create: { id, userId, ...data },
    update: data,
    select: { id: true, createdAt: true },
  });
  return NextResponse.json(saved, { status: 201 });
}
