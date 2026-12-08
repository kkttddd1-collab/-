import "server-only";
import nodemailer from "nodemailer";

/**
 * Отправка писем. Провайдер выбирается по переменным окружения:
 *  — Resend: RESEND_API_KEY + MAIL_FROM (нужен свой домен);
 *  — SMTP (подходит Gmail без своего домена): SMTP_USER + SMTP_PASS (пароль приложения),
 *    необязательно SMTP_HOST (по умолчанию smtp.gmail.com), SMTP_PORT (по умолчанию 465), MAIL_FROM.
 * Если заданы оба, используется Resend.
 */
export type MailProvider = "resend" | "smtp";

export function mailProvider(env: Record<string, string | undefined> = process.env): MailProvider | null {
  if (env.RESEND_API_KEY && env.MAIL_FROM) return "resend";
  if (env.SMTP_USER && env.SMTP_PASS) return "smtp";
  return null;
}

export function mailConfigured(): boolean {
  return mailProvider() !== null;
}

/** Подпись «от кого» для SMTP: свой MAIL_FROM или имя сервиса + адрес почтового ящика. */
export function smtpFrom(env: Record<string, string | undefined> = process.env): string {
  return env.MAIL_FROM?.trim() || `Умная корзина <${env.SMTP_USER}>`;
}

function smtpTransport(env: Record<string, string | undefined> = process.env) {
  const port = Number(env.SMTP_PORT) || 465;
  return nodemailer.createTransport({
    host: env.SMTP_HOST?.trim() || "smtp.gmail.com",
    port,
    secure: port === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

/** Отправляет письмо. Возвращает false при любом сбое (вызывающий код решает, что делать дальше); ключи в журнал не попадают. */
export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  const provider = mailProvider();
  try {
    if (provider === "resend") {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, text }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!r.ok) console.error("sendMail resend", r.status);
      return r.ok;
    }
    if (provider === "smtp") {
      await smtpTransport().sendMail({ from: smtpFrom(), to, subject, text });
      return true;
    }
    return false;
  } catch (e) {
    console.error("sendMail", provider, e instanceof Error ? e.message : "error");
    return false;
  }
}
