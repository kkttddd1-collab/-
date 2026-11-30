import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { jsonError } from "@/server/http";
import { pushConfigured, sendPushDetailed } from "@/server/push";

export async function POST() {
  const userId = (await auth())?.user?.id;
  if (!userId) return jsonError(401, "Нужно войти в аккаунт");
  if (!pushConfigured()) return jsonError(503, "Уведомления на сервере ещё не настроены");
  const r = await sendPushDetailed([userId], "test", { title: "Умная корзина", body: "Уведомления работают 🎉", url: "/" });
  if (r.sent) return NextResponse.json({ sent: r.sent });
  if (!r.devices) return jsonError(404, "Устройство не подписано. Нажмите «Выключить», затем «Включить» ещё раз.");
  return jsonError(502, `Сервис уведомлений телефона отказал (${r.errors[0] ?? "неизвестная ошибка"})`);
}
