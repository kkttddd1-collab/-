"use server";

import { headers } from "next/headers";
import { auth } from "@/auth";
import { prisma } from "@/server/db";
import { mailConfigured, sendMail } from "@/server/mail";
import { createResetToken, siteUrl } from "@/server/password-reset";
import { rateLimit } from "@/server/rate-limit";
import { isAdminEmail } from "@/server/stats";

export type ResetLinkResult = { ok: true; url: string; mailto: string } | { ok: false; error: string };

/** Владелец создаёт ссылку для смены пароля пользователя (когда письма с сайта не отправляются) и передаёт её сам. */
export async function createResetLink(rawEmail: string): Promise<ResetLinkResult> {
  if (!isAdminEmail((await auth())?.user?.email)) return { ok: false, error: "Нет доступа" };
  const email = String(rawEmail).trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) return { ok: false, error: "Такого пользователя нет" };
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const base = siteUrl() ?? (host ? `${host.startsWith("localhost") ? "http" : "https"}://${host}` : null);
  if (!base) return { ok: false, error: "Не удалось определить адрес сайта" };
  const url = `${base}/reset-password?token=${await createResetToken(user.id, "admin")}`;
  const body = `Здравствуйте!\n\nВот ссылка, по которой можно задать новый пароль для «Самобранки» (действует 24 часа, работает один раз):\n${url}\n\nВаши меню и настройки сохранятся.`;
  return { ok: true, url, mailto: `mailto:${email}?subject=${encodeURIComponent("Самобранка: смена пароля")}&body=${encodeURIComponent(body)}` };
}

export type TestMailResult = { ok: true; to: string } | { ok: false; error: string };

/** Пробное письмо владельцу на его собственный адрес — чтобы проверить настройку почты, не дожидаясь реального сброса пароля. */
export async function sendTestMail(): Promise<TestMailResult> {
  const to = (await auth())?.user?.email;
  if (!isAdminEmail(to) || !to) return { ok: false, error: "Нет доступа" };
  if (!mailConfigured()) return { ok: false, error: "Почта не настроена: заполните SMTP_HOST, SMTP_USER и SMTP_PASS в файле .env на сервере (см. README)" };
  if (!(await rateLimit(`testmail:${to}`, 5, 600))) return { ok: false, error: "Слишком часто. Подождите несколько минут." };
  const ok = await sendMail(to, "Самобранка: проверка почты", "Если вы читаете это письмо, отправка писем с сайта настроена правильно. Теперь ссылки для смены пароля будут приходить пользователям сами.");
  return ok ? { ok: true, to } : { ok: false, error: "Не удалось отправить. Проверьте SMTP_* в файле .env на сервере и журнал: docker compose logs app." };
}
