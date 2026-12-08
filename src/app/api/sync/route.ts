import { after, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { jsonError, readJson, zodError } from "@/server/http";
import { applyLivePatch, patchSchema, peersOf, pollLive } from "@/server/live-sync";
import { crossSite } from "@/server/origin";
import { touchUser } from "@/server/presence";
import { rateLimit } from "@/server/rate-limit";

export const dynamic = "force-dynamic";

const deviceId = z.string().regex(/^[\w-]{8,64}$/);

/**
 * Опрос: `?rev=N&device=ID`. Ответ почти всегда крошечный — { rev, peers }; полный документ приходит,
 * только если версия на сервере новее (или `full=1`). `peers` — сколько ещё устройств сейчас открыто (нужно, чтобы опрашивать чаще).
 */
export async function GET(req: Request) {
  const userId = (await auth())?.user?.id;
  if (!userId) return jsonError(401, "Нужно войти в аккаунт");
  // Журнал заходов для владельца: после ответа, чтобы не задерживать опрос.
  after(() => touchUser(userId));
  const q = new URL(req.url).searchParams;
  const device = deviceId.safeParse(q.get("device") ?? "");
  if (!device.success) return jsonError(400, "Нет идентификатора устройства");
  const rev = Math.max(0, Math.floor(Number(q.get("rev") ?? "0")) || 0);
  const r = await pollLive(userId, device.data, rev, q.get("full") === "1");
  return NextResponse.json(r, { headers: { "Cache-Control": "no-store" } });
}

const postBody = z.object({ device: deviceId, patch: patchSchema });

/** Правка устройства: накладывается на актуальное состояние под блокировкой; в ответ — новый документ и версия. */
export async function POST(req: Request) {
  if (crossSite(req)) return jsonError(403, "Запрещено");
  const userId = (await auth())?.user?.id;
  if (!userId) return jsonError(401, "Нужно войти в аккаунт");
  const raw = await readJson(req);
  if (JSON.stringify(raw ?? "").length > 1_500_000) return jsonError(413, "Слишком много данных");
  if (!(await rateLimit(`sync:${userId}`, 240, 60))) return jsonError(429, "Слишком часто. Подождите минуту.");
  const parsed = postBody.safeParse(raw);
  if (!parsed.success) return zodError(parsed.error);
  try {
    const r = await applyLivePatch(userId, parsed.data.patch);
    if ("status" in r) return jsonError(r.status, r.error);
    return NextResponse.json({ ...r, peers: await peersOf(userId, parsed.data.device) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("sync", e instanceof Error ? e.message : "error");
    return jsonError(500, "Не удалось сохранить данные");
  }
}
