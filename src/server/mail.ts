import "server-only";

/** Отправка писем настроена, только если заданы ключ почтового сервиса (Resend) и адрес отправителя. */
export function mailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);
}

/** Отправляет письмо через Resend. Возвращает false при любом сбое (вызывающий код решает, что делать дальше). */
export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  if (!mailConfigured()) return false;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) console.error("sendMail", r.status);
    return r.ok;
  } catch (e) {
    console.error("sendMail", e);
    return false;
  }
}
