"use client";

import * as React from "react";
import { PUSH_SCOPE, PUSH_SCRIPT } from "@/lib/push-reg";

/**
 * Регистрирует службу уведомлений один раз при запуске приложения (а не по нажатию кнопки),
 * чтобы к моменту включения уведомлений она уже была установлена и активна — так надёжнее на iPhone.
 * Старые регистрации с другими именами файла один раз убираем.
 */
export function SwRegister() {
  React.useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let cancelled = false;
    (async () => {
      try {
        // Старые регистрации (в корне сайта) убираем — на iPhone они могут быть «залипшими».
        const regs = await navigator.serviceWorker.getRegistrations();
        for (const r of regs) if (!r.scope.endsWith(PUSH_SCOPE)) await r.unregister().catch(() => false);
        if (!cancelled) await navigator.serviceWorker.register(PUSH_SCRIPT, { scope: PUSH_SCOPE, updateViaCache: "none" });
      } catch {
        /* уведомления просто не будут доступны — остальное работает */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}
