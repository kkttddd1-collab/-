/**
 * Служба уведомлений регистрируется в отдельной «области» (scope). iPhone может навсегда «зависнуть» на подписке
 * в старой регистрации после отмены подписки, а новая область — это новая регистрация без прошлого состояния.
 */
export const PUSH_SCOPE = "/push-v2/";
export const PUSH_SCRIPT = "/push-sw.js";
/** Служба работы без интернета (public/sw.js): страницы и каталог из кэша, когда нет связи. */
export const OFFLINE_SCOPE = "/";
export const OFFLINE_SCRIPT = "/sw.js";

export async function getPushRegistration(timeoutMs = 15000): Promise<ServiceWorkerRegistration> {
  const reg = await navigator.serviceWorker.register(PUSH_SCRIPT, { scope: PUSH_SCOPE, updateViaCache: "none" });
  const worker = reg.active ?? reg.waiting ?? reg.installing;
  if (!worker) throw new Error("Служба уведомлений не запустилась");
  if (worker.state === "activated") return reg;
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Служба уведомлений не активировалась за ${timeoutMs / 1000} с (состояние: ${worker.state})`)), timeoutMs);
    const check = () => {
      if (worker.state === "activated") {
        clearTimeout(timer);
        resolve();
      } else if (worker.state === "redundant") {
        clearTimeout(timer);
        reject(new Error("Служба уведомлений не установилась"));
      }
    };
    worker.addEventListener("statechange", check);
    check();
  });
  return reg;
}

/** Подписка этого устройства (если подписки или службы нет — null). */
export async function currentPushSubscription(): Promise<PushSubscription | null> {
  try {
    const reg = await navigator.serviceWorker.getRegistration(PUSH_SCOPE);
    return (await reg?.pushManager.getSubscription()) ?? null;
  } catch {
    return null;
  }
}
