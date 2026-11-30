"use client";

import { Copy, Play, RotateCcw } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { PUSH_SCOPE, PUSH_SCRIPT, getPushRegistration } from "@/lib/push-reg";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";

const b64 = (s: string) => {
  const raw = atob(
    (s + "=".repeat((4 - (s.length % 4)) % 4))
      .replace(/-/g, "+")
      .replace(/_/g, "/"),
  );
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};
const host = (u: string) => {
  try {
    return new URL(u).host;
  } catch {
    return u.slice(0, 30);
  }
};
const timeout = <T,>(p: Promise<T>, ms: number, what: string) =>
  Promise.race([
    p,
    new Promise<T>((_, rej) =>
      setTimeout(
        () => rej(new Error(`нет ответа за ${ms / 1000} с (${what})`)),
        ms,
      ),
    ),
  ]);

/** Пошаговая диагностика уведомлений: каждый шаг пишется в журнал сразу, поэтому видно, где именно остановилось. */
export default function PushTestPage() {
  const [log, setLog] = React.useState<string[]>([]);
  const [running, setRunning] = React.useState(false);
  const add = (line: string) =>
    setLog((l) => [...l, `${new Date().toLocaleTimeString("ru-RU")}  ${line}`]);

  const run = async () => {
    setRunning(true);
    setLog([]);
    try {
      const standalone =
        window.matchMedia?.("(display-mode: standalone)").matches ||
        (navigator as unknown as { standalone?: boolean }).standalone === true;
      add(
        `1. Устройство: ${navigator.userAgent.match(/(iPhone|iPad|Android|Windows|Macintosh)[^;)]*/)?.[0] ?? "?"}; приложение с экрана «Домой»: ${standalone ? "да" : "НЕТ"}`,
      );
      add(
        `2. Службы: ${"serviceWorker" in navigator ? "да" : "НЕТ"}; Push: ${"PushManager" in window ? "да" : "НЕТ"}; Notification: ${"Notification" in window ? Notification.permission : "НЕТ"}`,
      );
      if (!("serviceWorker" in navigator) || !("PushManager" in window))
        return add(
          "СТОП: этот браузер не умеет push. На iPhone откройте сайт с иконки на экране «Домой».",
        );

      const info = await (await fetch("/api/push")).json();
      add(
        `3. Сервер: настроен=${info.configured}; ключ=${info.publicKey ? `${info.publicKey.length} симв.` : "нет"}; подписок в аккаунте=${info.subscriptions?.length ?? "?"} ${info.subscriptions ? "" : "(вы не вошли?)"}`,
      );

      const f = await fetch("/push-sw.js", { cache: "no-store" });
      const body = await f.text();
      add(
        `4. Файл службы: ${f.status}, ${f.headers.get("content-type")}, ${body.length} байт, начало: «${body.slice(0, 30).replace(/\n/g, " ")}»`,
      );

      const regs = await navigator.serviceWorker.getRegistrations();
      add(`5. Регистраций службы: ${regs.length}`);
      for (const r of regs)
        add(
          `   • active=${r.active?.state ?? "—"} waiting=${r.waiting?.state ?? "—"} installing=${r.installing?.state ?? "—"} ${(r.active ?? r.waiting ?? r.installing)?.scriptURL.replace(location.origin, "") ?? ""}`,
        );
      add(
        `   управляет страницей: ${navigator.serviceWorker.controller ? "да" : "нет"}`,
      );

      add(`6. Регистрирую службу в области ${PUSH_SCOPE}…`);
      const t6 = Date.now();
      const reg = await timeout(getPushRegistration(), 20000, "регистрация");
      add(
        `   готово за ${Math.round((Date.now() - t6) / 100) / 10} с: active=${reg.active?.state ?? "—"} waiting=${reg.waiting?.state ?? "—"} installing=${reg.installing?.state ?? "—"} (${PUSH_SCRIPT})`,
      );
      const ready = reg;

      let sub: PushSubscription | null = null;
      try {
        sub = await timeout(
          ready.pushManager.getSubscription(),
          10000,
          "getSubscription",
        );
        add(`8. Текущая подписка: ${sub ? host(sub.endpoint) : "нет"}`);
      } catch (e) {
        add(
          `8. Подписка не прочитана: ${(e as Error).name}: ${(e as Error).message}`,
        );
      }

      if (Notification.permission !== "granted") {
        add("9. Запрашиваю разрешение…");
        add(
          `   ответ: ${await timeout(Notification.requestPermission(), 60000, "разрешение")}`,
        );
      }

      if (!sub) {
        add("10. Подписываюсь (обращение к серверу Apple/Google)…");
        const t0 = Date.now();
        sub = await timeout(
          ready.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: b64(info.publicKey),
          }),
          25000,
          "subscribe",
        );
        add(
          `    готово за ${Math.round((Date.now() - t0) / 100) / 10} с: ${host(sub.endpoint)}`,
        );
      }

      const save = await fetch("/api/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscription: sub.toJSON(),
          topics: { expiring: true, menu: true },
        }),
      });
      add(
        `11. Сохранение на сервере: ${save.status} ${save.ok ? "" : await save.text()}`,
      );

      const test = await fetch("/api/push/test", { method: "POST" });
      add(
        `12. Тестовое уведомление: ${test.status} ${(await test.text()).slice(0, 200)}`,
      );
      add(
        test.ok
          ? "ГОТОВО: уведомление должно прийти через несколько секунд."
          : "СТОП: см. строку 12.",
      );
    } catch (e) {
      add(`ОШИБКА: ${(e as Error).name}: ${(e as Error).message}`);
    } finally {
      setRunning(false);
    }
  };

  // Ключ подгружаем заранее, чтобы «быстрая подписка» вызывалась сразу после нажатия, без сетевых запросов.
  const [publicKey, setPublicKey] = React.useState<string | null>(null);
  React.useEffect(() => {
    fetch("/api/push")
      .then((r) => r.json())
      .then((j: { publicKey?: string }) => setPublicKey(j.publicKey ?? null))
      .catch(() => {});
  }, []);

  /** Подписка сразу по нажатию (жест пользователя), с долгим ожиданием и счётчиком. */
  const quick = async (asString: boolean) => {
    if (!publicKey)
      return add("Ключ ещё не загружен — подождите секунду и повторите.");
    setRunning(true);
    setLog([]);
    let ticker: ReturnType<typeof setInterval> | undefined;
    try {
      add(
        `Быстрая подписка (${asString ? "ключ строкой" : "ключ байтами"}); разрешение: ${Notification.permission}`,
      );
      const regPromise = navigator.serviceWorker.getRegistration(PUSH_SCOPE);
      const reg = (await regPromise) ?? (await getPushRegistration());
      add(`Служба: ${reg.active?.state ?? "нет активной"}`);
      try {
        add(
          `permissionState: ${await reg.pushManager.permissionState({ userVisibleOnly: true })}`,
        );
      } catch (e) {
        add(`permissionState: ${(e as Error).message}`);
      }
      const t0 = Date.now();
      ticker = setInterval(
        () => add(`   …ждём ${Math.round((Date.now() - t0) / 1000)} с`),
        10000,
      );
      const sub = await timeout(
        reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: (asString
            ? publicKey
            : b64(publicKey)) as BufferSource,
        }),
        90000,
        "subscribe",
      );
      add(
        `ПОДПИСКА ПОЛУЧЕНА за ${Math.round((Date.now() - t0) / 100) / 10} с: ${host(sub.endpoint)}`,
      );
      const save = await fetch("/api/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscription: sub.toJSON(),
          topics: { expiring: true, menu: true },
        }),
      });
      add(`Сохранение: ${save.status}`);
      const test = await fetch("/api/push/test", { method: "POST" });
      add(`Тест: ${test.status} ${(await test.text()).slice(0, 200)}`);
    } catch (e) {
      add(`ОШИБКА: ${(e as Error).name}: ${(e as Error).message}`);
    } finally {
      if (ticker) clearInterval(ticker);
      setRunning(false);
    }
  };

  const reset = async () => {
    const regs = await navigator.serviceWorker.getRegistrations();
    for (const r of regs) {
      const s = await r.pushManager.getSubscription().catch(() => null);
      await s?.unsubscribe().catch(() => false);
      await r.unregister().catch(() => false);
    }
    add(
      `Сброшено регистраций: ${regs.length}. Закройте приложение, откройте снова и запустите проверку.`,
    );
  };

  return (
    <>
      <PageHeader
        title="Диагностика уведомлений"
        description="Нажмите «Запустить» и пришлите скриншот журнала."
      />
      <div className="flex flex-wrap gap-2">
        <Button onClick={run} disabled={running}>
          <Play /> {running ? "Проверяем…" : "Запустить"}
        </Button>
        <Button
          variant="outline"
          onClick={() => quick(false)}
          disabled={running || !publicKey}
        >
          Быстрая подписка (до 90 с)
        </Button>
        <Button
          variant="outline"
          onClick={() => quick(true)}
          disabled={running || !publicKey}
        >
          Быстрая, ключ строкой
        </Button>
        <Button variant="outline" onClick={reset} disabled={running}>
          <RotateCcw /> Сбросить службы
        </Button>
        <Button
          variant="ghost"
          onClick={() =>
            navigator.clipboard
              ?.writeText(log.join("\n"))
              .then(() => toast.success("Журнал скопирован"))
          }
          disabled={!log.length}
        >
          <Copy /> Копировать
        </Button>
      </div>
      <pre className="mt-4 min-h-40 overflow-x-auto whitespace-pre-wrap break-words rounded-2xl border bg-card p-3 text-[13px] leading-relaxed">
        {log.join("\n") || "Журнал пуст."}
      </pre>
    </>
  );
}
