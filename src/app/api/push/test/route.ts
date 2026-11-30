import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { jsonError } from "@/server/http";
import { pushConfigured, sendPush } from "@/server/push";

export async function POST() {
  const userId = (await auth())?.user?.id;
  if (!userId) return jsonError(401, "Нужно войти в аккаунт");
  if (!pushConfigured()) return jsonError(503, "Уведомления на сервере ещё не настроены");
  const n = await sendPush([userId], "menu", { title: "Умная корзина", body: "Уведомления работают 🎉", url: "/" });
  return n ? NextResponse.json({ sent: n }) : jsonError(404, "Нет подписанных устройств");
}
