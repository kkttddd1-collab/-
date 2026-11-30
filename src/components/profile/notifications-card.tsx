"use client";

import { Bell, BellOff, Loader2 } from "lucide-react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SwitchRow } from "@/components/ui/primitives";

type Topics = { expiring: boolean; menu: boolean };

const b64 = (s: string) => {
  const raw = atob((s + "=".repeat((4 - (s.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/** Регистрация службы с уже АКТИВНЫМ обработчиком (подписаться на push можно только через неё). */
async function activeReg(fresh = false): Promise<ServiceWorkerRegistration> {
  if (fresh) {
    for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
  }
  if (!(await navigator.serviceWorker.getRegistration("/"))) await navigator.serviceWorker.register("/sw.js");
  // ready отдаёт регистрацию, у которой обработчик уже активен
  return navigator.serviceWorker.ready;
}

class StepError extends Error {
  constructor(step: string, cause: unknown) {
    const c = cause as { name?: string; message?: string };
    super(`${step}: ${c?.name && c.name !== "Error" ? `${c.name}. ` : ""}${c?.message ?? String(cause)}`);
  }
}

async function step<T>(name: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof StepError) throw e;
    throw new StepError(name, e);
  }
}

/** Некоторые браузеры (особенно iOS) могут «зависнуть» на подписке — не даём кнопке блокироваться навсегда. */
function withTimeout<T>(p: Promise<T>, ms = 15000): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("Телефон не ответил. Закройте приложение, откройте снова и повторите.")), ms))]);
}

async function save(sub: PushSubscription, topics: Topics) {
  const r = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscription: sub.toJSON(), topics }) });
  if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "Не удалось сохранить подписку");
}

/** Push-уведомления: «срок годности подходит» и «новое меню готово». */
export function NotificationsCard() {
  const { status } = useSession();
  const [supported, setSupported] = React.useState<boolean | null>(null);
  const [server, setServer] = React.useState<{ configured: boolean; publicKey: string | null } | null>(null);
  /** Подписка этого устройства есть на сервере (уведомления включены). */
  const [enabledOnServer, setEnabledOnServer] = React.useState(false);
  const [topics, setTopics] = React.useState<Topics>({ expiring: true, menu: true });
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);
  const [diag, setDiag] = React.useState<string[]>([]);

  React.useEffect(() => {
    const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    setDiag([
      `Открыто как приложение с экрана «Домой»: ${standalone ? "да" : "нет"}`,
      `Уведомления в браузере: ${"Notification" in window ? "поддерживаются" : "не поддерживаются"}`,
      `Разрешение: ${"Notification" in window ? ({ default: "ещё не спрашивали", granted: "дано", denied: "запрещено" } as Record<string, string>)[Notification.permission] : "—"}`,
    ]);
    const ok = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    setSupported(ok);
    if (!ok || status !== "authenticated") return;
    (async () => {
      const j = (await (await fetch("/api/push")).json()) as { configured: boolean; publicKey: string | null; subscriptions: { endpoint: string; topics: Topics }[] };
      setServer(j);
      const reg = await navigator.serviceWorker.getRegistration("/");
      const cur = await reg?.pushManager.getSubscription();
      const mine = j.subscriptions.find((s) => s.endpoint === cur?.endpoint);
      setEnabledOnServer(!!mine);
      if (mine) setTopics(mine.topics);
    })().catch(() => {});
  }, [status]);

  if (status !== "authenticated")
    return (
      <p className="text-sm text-muted-foreground">
        Чтобы получать напоминания, <Link href="/login" className="font-medium text-primary underline">войдите в аккаунт</Link>.
      </p>
    );
  if (supported === false)
    return (
      <p className="text-sm text-muted-foreground">
        Этот браузер не поддерживает уведомления. На iPhone откройте сайт с экрана «Домой» (Поделиться → На экран «Домой»), на Android — в Chrome.
      </p>
    );
  if (server && !server.configured) return <p className="text-sm text-muted-foreground">Уведомления на сервере пока не настроены.</p>;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      const msg = (e as Error).message || "Не получилось";
      setProblem(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const enable = () =>
    run(async () => {
      setProblem(null);
      if (!server?.publicKey) throw new Error("Сервер: уведомления ещё не настроены на сайте");
      if (Notification.permission === "denied") throw new Error("Разрешение: уведомления запрещены. Откройте Настройки телефона → Уведомления → Умная корзина → «Разрешить уведомления»");
      if (Notification.permission !== "granted") {
        const perm = await step("Разрешение", () => withTimeout(Notification.requestPermission(), 60000));
        if (perm !== "granted") throw new Error("Разрешение: вы не разрешили уведомления. Нажмите «Включить» ещё раз и выберите «Разрешить»");
      }
      const key = b64(server.publicKey);
      const reg = await step("Служба уведомлений", () => withTimeout(activeReg()));
      // Подписка браузера остаётся даже после «Выключить» — используем её; если сломалась, создаём заново.
      let sub = await step("Подписка", () => reg.pushManager.getSubscription());
      if (!sub) {
        try {
          sub = await withTimeout(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
        } catch {
          // Повторная попытка с чистой регистрацией службы — помогает на iPhone после отключения.
          sub = await step("Подписка", async () => {
            const fresh = await withTimeout(activeReg(true));
            return withTimeout(fresh.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
          });
        }
      }
      await step("Сохранение на сервере", () => withTimeout(save(sub!, topics)));
      setEnabledOnServer(true);
      toast.success("Уведомления включены");
    });

  const disable = () =>
    run(async () => {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const cur = await reg?.pushManager.getSubscription();
      // Отключаем на сервере; саму подписку браузера не трогаем, чтобы повторное включение работало сразу.
      if (cur) await fetch("/api/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: cur.endpoint }) });
      setEnabledOnServer(false);
      toast("Уведомления выключены");
    });

  const change = async (patch: Partial<Topics>) => {
    const next = { ...topics, ...patch };
    setTopics(next);
    try {
      const cur = await (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription();
      if (cur) await save(cur, next);
    } catch {
      toast.error("Не удалось сохранить");
    }
  };

  return (
    <div className="space-y-3">
      {problem && (
        <div role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger">
          <b>Не получилось.</b> {problem}
        </div>
      )}
      {enabledOnServer ? (
        <>
          <SwitchRow id="n-exp" label="Срок годности продуктов" hint="Раз в день, если что-то из «Есть дома» скоро испортится" checked={topics.expiring} onCheckedChange={(v) => change({ expiring: v })} />
          <SwitchRow id="n-menu" label="Новое меню готово" hint="Когда кто-то из семьи составил общее меню" checked={topics.menu} onCheckedChange={(v) => change({ menu: v })} />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const r = await fetch("/api/push/test", { method: "POST" });
                  if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "Не получилось");
                  toast.success("Отправили тестовое уведомление");
                })
              }
            >
              <Bell /> Проверить
            </Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={disable}>
              <BellOff /> Выключить на этом устройстве
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">Напомним, когда продукты дома подходят к концу срока годности, и сообщим, что семейное меню готово.</p>
          <Button disabled={busy} onClick={enable}>
            {busy && <Loader2 className="animate-spin" />}
            <Bell /> Включить уведомления
          </Button>
        </>
      )}
      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer">Проверка устройства</summary>
        <ul className="mt-1.5 space-y-0.5">
          {diag.map((d) => (
            <li key={d}>{d}</li>
          ))}
          <li>Сервер уведомлений: {server ? (server.configured ? "настроен" : "не настроен") : "проверяем…"}</li>
        </ul>
      </details>
    </div>
  );
}
