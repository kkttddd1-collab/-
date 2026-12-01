import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { mergeShared, type SharedState } from "@/domain/household-merge";
import { prisma } from "@/server/db";
import { jsonError, readJson, zodError } from "@/server/http";
import { newCode, sharedStateSchema } from "@/server/household";
import { crossSite } from "@/server/origin";
import { rateLimit } from "@/server/rate-limit";
import { sendPush } from "@/server/push";

export const dynamic = "force-dynamic";

const uid = async () => (await auth())?.user?.id ?? null;
const mask = (email: string) => {
  const [local, domain = ""] = email.split("@");
  return `${local.slice(0, 2)}***@${domain}`;
};

/** Состав семьи: имя (или скрытая почта), без чужих адресов целиком. */
async function view(householdId: string, userId: string) {
  const h = await prisma.household.findUniqueOrThrow({
    where: { id: householdId },
    select: { code: true, version: true, members: { orderBy: { joinedAt: "asc" }, select: { userId: true, user: { select: { name: true, email: true } } } } },
  });
  return {
    code: h.code,
    version: h.version,
    members: h.members.length,
    people: h.members.map((m) => ({ name: m.user.name?.trim() || mask(m.user.email), you: m.userId === userId })),
  };
}

/** Статус семьи и (если версия новее известной клиенту) общее состояние. */
export async function GET(req: Request) {
  const userId = await uid();
  if (!userId) return jsonError(401, "Нужно войти в аккаунт");
  const m = await prisma.householdMember.findUnique({ where: { userId }, include: { household: { select: { id: true, version: true, state: true } } } });
  if (!m) return NextResponse.json({ household: null });
  const since = Number(new URL(req.url).searchParams.get("since") ?? "0");
  const h = m.household;
  return NextResponse.json({ household: await view(h.id, userId), state: h.version > since ? h.state : undefined });
}

const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), state: sharedStateSchema }),
  z.object({ action: z.literal("join"), code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{8}$/, "Код — 8 символов") }),
]);

export async function POST(req: Request) {
  if (crossSite(req)) return jsonError(403, "Запрещено");
  const userId = await uid();
  if (!userId) return jsonError(401, "Войдите в аккаунт, чтобы вести общий список");
  const raw = await readJson(req);
  if (JSON.stringify(raw ?? "").length > 1_000_000) return jsonError(413, "Слишком много данных");
  // Защита от подбора кода приглашения.
  if (!(await rateLimit(`household:${userId}`, 15, 600))) return jsonError(429, "Слишком много попыток. Подождите несколько минут.");
  const parsed = body.safeParse(raw);
  if (!parsed.success) return zodError(parsed.error);
  if (await prisma.householdMember.findUnique({ where: { userId } })) return jsonError(409, "Вы уже состоите в семье. Сначала выйдите из неё.");
  const b = parsed.data;
  if (b.action === "create") {
    const h = await prisma.household.create({
      data: { code: newCode(), state: b.state as object, members: { create: { userId } } },
    });
    return NextResponse.json({ household: await view(h.id, userId), state: h.state });
  }
  const found = await prisma.household.findUnique({ where: { code: b.code }, include: { _count: { select: { members: true } } } });
  if (!found) return jsonError(404, "Семья с таким кодом не найдена");
  if (found._count.members >= 10) return jsonError(409, "В семье уже 10 участников");
  await prisma.householdMember.create({ data: { userId, householdId: found.id } });
  return NextResponse.json({ household: await view(found.id, userId), state: found.state });
}

const putBody = z.object({ baseVersion: z.number().int().min(0), state: sharedStateSchema });

export async function PUT(req: Request) {
  if (crossSite(req)) return jsonError(403, "Запрещено");
  const userId = await uid();
  if (!userId) return jsonError(401, "Нужно войти в аккаунт");
  const raw = await readJson(req);
  if (JSON.stringify(raw ?? "").length > 1_000_000) return jsonError(413, "Слишком много данных");
  const parsed = putBody.safeParse(raw);
  if (!parsed.success) return zodError(parsed.error);
  const m = await prisma.householdMember.findUnique({ where: { userId }, include: { household: true } });
  if (!m) return jsonError(404, "Вы не состоите в семье");
  const h = m.household;
  const server = h.state as unknown as SharedState;
  const merged = mergeShared(server, parsed.data.state as unknown as SharedState, parsed.data.baseVersion === h.version);
  if (JSON.stringify(merged) === JSON.stringify(server)) return NextResponse.json({ version: h.version, state: h.version === parsed.data.baseVersion ? undefined : merged });
  const upd = await prisma.household.update({ where: { id: h.id }, data: { state: merged as object, version: { increment: 1 } } });
  if (merged.plan && merged.plan.id !== server.plan?.id) {
    const others = await prisma.householdMember.findMany({ where: { householdId: h.id, NOT: { userId } }, select: { userId: true } });
    const who = (await prisma.user.findUnique({ where: { id: userId }, select: { name: true } }))?.name;
    void sendPush(others.map((o) => o.userId), "menu", { title: "Новое меню готово", body: `${who ? `${who} составил(а)` : "В семье составили"} меню на ${merged.plan.days.length} дн. — загляните в список покупок`, url: "/menu" });
  }
  return NextResponse.json({ version: upd.version, state: merged });
}

export async function DELETE(req: Request) {
  if (crossSite(req)) return jsonError(403, "Запрещено");
  const userId = await uid();
  if (!userId) return jsonError(401, "Нужно войти в аккаунт");
  const m = await prisma.householdMember.findUnique({ where: { userId } });
  if (!m) return NextResponse.json({ ok: true });
  await prisma.householdMember.delete({ where: { userId } });
  if ((await prisma.householdMember.count({ where: { householdId: m.householdId } })) === 0) await prisma.household.delete({ where: { id: m.householdId } }).catch(() => {});
  return NextResponse.json({ ok: true });
}
