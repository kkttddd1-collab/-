import { after, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { jsonError, readJson, zodError } from "@/server/http";
import { crossSite } from "@/server/origin";
import { clientIp, rateLimit } from "@/server/rate-limit";
import { prisma } from "@/server/db";
import { notifyAdminsOfSupport } from "@/server/push";

const schema = z.object({
  message: z.string().trim().min(5, "Напишите хотя бы пару слов").max(2000, "Слишком длинное сообщение (до 2000 знаков)"),
  email: z.string().trim().email("Проверьте адрес почты").max(200).optional().or(z.literal("")),
  page: z.string().max(200).optional(),
  /** Невидимое поле-ловушка для ботов: люди его не заполняют. */
  website: z.string().max(200).optional(),
});

export async function POST(req: Request) {
  if (crossSite(req)) return jsonError(403, "Запрещено");
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return zodError(parsed.error);
  const d = parsed.data;
  // боты: притворяемся, что всё получилось
  if (d.website) return NextResponse.json({ ok: true });
  const ip = clientIp(req.headers);
  if (!(await rateLimit(`support:ip:${ip}`, 5, 60 * 60))) return jsonError(429, "Вы отправили несколько сообщений подряд. Попробуйте через час.");
  const session = await auth();
  const userId = session?.user?.id ?? null;
  if (userId && !(await rateLimit(`support:user:${userId}`, 15, 24 * 60 * 60))) return jsonError(429, "Слишком много сообщений за сутки.");
  // общий потолок: защита базы от лавины сообщений
  if (!(await rateLimit("support:all", 500, 24 * 60 * 60))) return jsonError(503, "Поддержка сейчас перегружена. Попробуйте позже.");
  const from = session?.user?.email ?? (d.email || null);
  await prisma.supportMessage.create({ data: { userId, email: from, message: d.message, page: d.page || null } });
  // уведомление владельцу на телефон; сбой доставки не должен ломать отправку сообщения
  after(() => notifyAdminsOfSupport(d.message, from).catch(() => {}));
  return NextResponse.json({ ok: true });
}
