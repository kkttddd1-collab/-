import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "./db";

/** Сколько живёт ссылка для смены пароля. */
export const RESET_TTL_MS = 24 * 60 * 60 * 1000;

/** Отметка в тексте заявки в «Сообщениях»: по ней страница владельца показывает кнопку «Создать ссылку». */
export const RESET_REQUEST_MARK = "[сброс пароля]";

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Создаёт одноразовую ссылку для смены пароля. Прежние неиспользованные ссылки пользователя гасятся.
 * Токен виден только здесь (его отправляют по почте или показывают владельцу) — в базе лежит лишь хэш.
 */
export async function createResetToken(userId: string, source: "user" | "admin"): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await prisma.$transaction([
    prisma.passwordReset.deleteMany({ where: { userId, usedAt: null } }),
    prisma.passwordReset.create({ data: { userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + RESET_TTL_MS), source } }),
  ]);
  return token;
}

/** Действующая ссылка (не просрочена, не использована) → пользователь, иначе null. */
export async function findValidReset(token: string) {
  if (!/^[\w-]{20,100}$/.test(token)) return null;
  const r = await prisma.passwordReset.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: { select: { id: true, email: true } } } });
  if (!r || r.usedAt || r.expiresAt.getTime() < Date.now()) return null;
  return r;
}

/** Адрес сайта для ссылок в письмах: только из настроек, а не из заголовков запроса (иначе ссылку можно подменить). */
export function siteUrl(): string | null {
  const explicit = process.env.APP_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return vercel ? `https://${vercel}` : null;
}
