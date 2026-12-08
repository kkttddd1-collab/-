import { after, NextResponse } from "next/server";
import { forgotPasswordSchema } from "@/lib/schemas";
import { prisma } from "@/server/db";
import { jsonError, readJson, zodError } from "@/server/http";
import { mailConfigured, sendMail } from "@/server/mail";
import { crossSite } from "@/server/origin";
import { createResetToken, RESET_REQUEST_MARK, siteUrl } from "@/server/password-reset";
import { notifyAdminsOfSupport } from "@/server/push";
import { clientIp, rateLimit } from "@/server/rate-limit";

/**
 * Запрос на восстановление пароля. Ответ одинаков для любого адреса — так нельзя выяснить, кто зарегистрирован.
 * Есть почтовый сервис — письмо со ссылкой уходит сразу; нет — заявка попадает владельцу сайта в «Сообщения».
 */
export async function POST(req: Request) {
  if (crossSite(req)) return jsonError(403, "Запрещено");
  const parsed = forgotPasswordSchema.safeParse(await readJson(req));
  if (!parsed.success) return zodError(parsed.error);
  const { email } = parsed.data;
  if (!(await rateLimit(`forgot:ip:${clientIp(req.headers)}`, 10, 3600)) || !(await rateLimit(`forgot:email:${email}`, 3, 3600))) {
    return jsonError(429, "Слишком много запросов. Попробуйте через час.");
  }
  const byMail = mailConfigured() && siteUrl() !== null;
  // Всё, что зависит от существования аккаунта, делаем после ответа: время ответа одинаково для любого адреса.
  after(async () => {
    try {
      const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
      if (!user) return;
      if (!byMail) return await queueForOwner(email);
      const token = await createResetToken(user.id, "user");
      const ok = await sendMail(
        email,
        "Умная корзина: смена пароля",
        `Здравствуйте!\n\nЧтобы задать новый пароль, откройте ссылку (она действует 24 часа и работает один раз):\n${siteUrl()}/reset-password?token=${token}\n\nЕсли вы не просили сменить пароль, просто проигнорируйте это письмо — пароль останется прежним.`,
      );
      if (!ok) await queueForOwner(email);
    } catch (e) {
      console.error("forgot", e instanceof Error ? e.message : "error");
    }
  });
  return NextResponse.json({ ok: true, byMail });
}

/** Нет почты — оставляем заявку владельцу (не чаще одной непрочитанной на адрес). */
async function queueForOwner(email: string) {
  const text = `${RESET_REQUEST_MARK} Просят восстановить доступ к аккаунту ${email}.`;
  const dup = await prisma.supportMessage.findFirst({ where: { email, readAt: null, message: { startsWith: RESET_REQUEST_MARK } }, select: { id: true } });
  if (dup) return;
  await prisma.supportMessage.create({ data: { email, message: text, page: "/forgot-password" } });
  await notifyAdminsOfSupport(text, email).catch(() => {});
}
