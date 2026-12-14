"use client";

import * as React from "react";
import { OFFLINE_SCOPE, OFFLINE_SCRIPT, PUSH_SCOPE, PUSH_SCRIPT } from "@/lib/push-reg";

/**
 * Регистрирует две службы при запуске приложения:
 *  • службу уведомлений (/push-sw.js в области /push-v2/) — заранее, а не по нажатию кнопки, так надёжнее на iPhone;
 *  • службу работы без интернета (/sw.js в корне) — только в рабочей сборке, чтобы не мешать разработке.
 * Старые регистрации с другими файлами один раз убираем (на iPhone они могут быть «залипшими»).
 */
export function SwRegister() {
  React.useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let cancelled = false;
    const offline = process.env.NODE_ENV === "production";
    (async () => {
      try {
        const regs = await navigator.serviceWorker.getRegistrations();
        for (const r of regs) {
          if (r.scope.endsWith(PUSH_SCOPE)) continue;
          const script = (r.active ?? r.waiting ?? r.installing)?.scriptURL ?? "";
          if (offline && new URL(r.scope).pathname === OFFLINE_SCOPE && script.endsWith(OFFLINE_SCRIPT)) continue;
          await r.unregister().catch(() => false);
        }
        if (cancelled) return;
        await navigator.serviceWorker.register(PUSH_SCRIPT, { scope: PUSH_SCOPE, updateViaCache: "none" }).catch(() => {});
        if (offline && !cancelled) await navigator.serviceWorker.register(OFFLINE_SCRIPT, { scope: OFFLINE_SCOPE, updateViaCache: "none" });
      } catch {
        /* без служб сайт работает как раньше: только с интернетом и без уведомлений */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}
