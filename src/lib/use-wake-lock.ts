"use client";

import * as React from "react";

/** Не даёт экрану погаснуть, пока открыт режим готовки (если браузер это поддерживает). */
export function useWakeLock(active: boolean) {
  const [supported, setSupported] = React.useState(false);
  const [on, setOn] = React.useState(false);
  React.useEffect(() => {
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void>; addEventListener: (e: string, f: () => void) => void }> } };
    setSupported(!!nav.wakeLock);
    if (!active || !nav.wakeLock) return;
    let lock: Awaited<ReturnType<NonNullable<typeof nav.wakeLock>["request"]>> | null = null;
    let cancelled = false;
    const acquire = async () => {
      try {
        lock = await nav.wakeLock!.request("screen");
        if (!cancelled) setOn(true);
        lock.addEventListener("release", () => setOn(false));
      } catch {
        setOn(false);
      }
    };
    void acquire();
    // при возврате на вкладку блокировка снимается системой — берём заново
    const onVisible = () => document.visibilityState === "visible" && void acquire();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release().catch(() => {});
    };
  }, [active]);
  return { supported, on };
}
