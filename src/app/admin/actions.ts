"use server";

import { headers } from "next/headers";
import { auth } from "@/auth";
import { prisma } from "@/server/db";
import { createResetToken, siteUrl } from "@/server/password-reset";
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
  const body = `Здравствуйте!\n\nВот ссылка, по которой можно задать новый пароль для «Умной корзины» (действует 24 часа, работает один раз):\n${url}\n\nВаши меню и настройки сохранятся.`;
  return { ok: true, url, mailto: `mailto:${email}?subject=${encodeURIComponent("Умная корзина: смена пароля")}&body=${encodeURIComponent(body)}` };
}
