import { getPushRegistration } from "@/lib/push-reg";

/** Системное уведомление о готовности таймера — работает, пока страница жива, в том числе свёрнутая. */
export function notifySupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export function notifyPermission(): NotificationPermission | "unsupported" {
  return notifySupported() ? Notification.permission : "unsupported";
}

/** Спрашивает разрешение один раз; вызывать из нажатия кнопки (iPhone разрешает только так). */
export async function askNotifyPermission(): Promise<void> {
  if (!notifySupported() || Notification.permission !== "default") return;
  try {
    await Notification.requestPermission();
  } catch {
    /* браузер не позволил спросить — остаются звук и сообщение на экране */
  }
}

/** Показывает уведомление; по нажатию открывает страницу готовки. Ошибки не пробрасывает. */
export async function notifyTimerDone(title: string, body: string, url: string): Promise<void> {
  if (!notifySupported() || Notification.permission !== "granted") return;
  const options: NotificationOptions = { body, icon: "/icon.png", badge: "/icon.png", tag: `timer-${title}`, data: { url } };
  try {
    const reg = await getPushRegistration(4000);
    await reg.showNotification(title, options);
    return;
  } catch {
    /* нет службы — пробуем обычное уведомление */
  }
  try {
    new Notification(title, options);
  } catch {
    /* уведомления недоступны */
  }
}
