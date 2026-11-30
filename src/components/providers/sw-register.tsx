"use client";

import * as React from "react";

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
        const regs = await navigator.serviceWorker.getRegistrations();
        for (const r of regs) {
          const url = (r.active ?? r.waiting ?? r.installing)?.scriptURL ?? "";
          if (!url.endsWith("/push-sw.js")) await r.unregister().catch(() => false);
        }
        if (!cancelled) await navigator.serviceWorker.register("/push-sw.js", { scope: "/", updateViaCache: "none" });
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
