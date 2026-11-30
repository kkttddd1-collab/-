"use client";

import { Copy, Play, RotateCcw } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";

const b64 = (s: string) => {
  const raw = atob((s + "=".repeat((4 - (s.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};
const host = (u: string) => {
  try {
    return new URL(u).host;
  } catch {
    return u.slice(0, 30);
  }
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const timeout = <T,>(p: Promise<T>, ms: number, what: string) =>
  Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(`нет ответа за ${ms / 1000} с (${what})`)), ms))]);

/** Пошаговая диагностика уведомлений: каждый шаг пишется в журнал сразу, поэтому видно, где именно остановилось. */
export default function PushTestPage() {
  const [log, setLog] = React.useState<string[]>([]);
  const [running, setRunning] = React.useState(false);
  const add = (line: string) => setLog((l) => [...l, `${new Date().toLocaleTimeString("ru-RU")}  ${line}`]);

  const run = async () => {
    setRunning(true);
    setLog([]);
    try {
      const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
      add(`1. Устройство: ${navigator.userAgent.match(/(iPhone|iPad|Android|Windows|Macintosh)[^;)]*/)?.[0] ?? "?"}; приложение с экрана «Домой»: ${standalone ? "да" : "НЕТ"}`);
      add(`2. Службы: ${"serviceWorker" in navigator ? "да" : "НЕТ"}; Push: ${"PushManager" in window ? "да" : "НЕТ"}; Notification: ${"Notification" in window ? Notification.permission : "НЕТ"}`);
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return add("СТОП: этот браузер не умеет push. На iPhone откройте сайт с иконки на экране «Домой».");

      const info = await (await fetch("/api/push")).json();
      add(`3. Сервер: настроен=${info.configured}; ключ=${info.publicKey ? `${info.publicKey.length} симв.` : "нет"}; подписок в аккаунте=${info.subscriptions?.length ?? "?"} ${info.subscriptions ? "" : "(вы не вошли?)"}`);

      const f = await fetch("/push-sw.js", { cache: "no-store" });
      const body = await f.text();
      add(`4. Файл службы: ${f.status}, ${f.headers.get("content-type")}, ${body.length} байт, начало: «${body.slice(0, 30).replace(/\n/g, " ")}»`);

      const regs = await navigator.serviceWorker.getRegistrations();
      add(`5. Регистраций службы: ${regs.length}`);
      for (const r of regs) add(`   • active=${r.active?.state ?? "—"} waiting=${r.waiting?.state ?? "—"} installing=${r.installing?.state ?? "—"} ${(r.active ?? r.waiting ?? r.installing)?.scriptURL.replace(location.origin, "") ?? ""}`);
      add(`   управляет страницей: ${navigator.serviceWorker.controller ? "да" : "нет"}`);

      add("6. Регистрирую службу…");
      const reg = await timeout(navigator.serviceWorker.register("/push-sw.js", { scope: "/", updateViaCache: "none" }), 10000, "register");
      const w = reg.active ?? reg.waiting ?? reg.installing;
      add(`   после регистрации: ${w ? w.state : "нет обработчика"}`);
      if (w && w.state !== "activated") {
        w.addEventListener("statechange", () => add(`   → состояние: ${w.state}`));
        const t0 = Date.now();
        while (Date.now() - t0 < 15000 && (w.state as string) !== "activated" && (w.state as string) !== "redundant") await sleep(250);
        add(`   через ${Math.round((Date.now() - t0) / 100) / 10} с: ${w.state}`);
      }
      add(`   у регистрации: active=${reg.active?.state ?? "—"} waiting=${reg.waiting?.state ?? "—"} installing=${reg.installing?.state ?? "—"}`);

      const ready = await timeout(navigator.serviceWorker.ready, 10000, "ready");
      add(`7. ready: active=${ready.active?.state ?? "—"}, тот же объект: ${ready === reg ? "да" : "нет"}`);

      let sub: PushSubscription | null = null;
      try {
        sub = await timeout(ready.pushManager.getSubscription(), 10000, "getSubscription");
        add(`8. Текущая подписка: ${sub ? host(sub.endpoint) : "нет"}`);
      } catch (e) {
        add(`8. Подписка не прочитана: ${(e as Error).name}: ${(e as Error).message}`);
      }

      if (Notification.permission !== "granted") {
        add("9. Запрашиваю разрешение…");
        add(`   ответ: ${await timeout(Notification.requestPermission(), 60000, "разрешение")}`);
      }

      if (!sub) {
        add("10. Подписываюсь (обращение к серверу Apple/Google)…");
        const t0 = Date.now();
        sub = await timeout(ready.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(info.publicKey) }), 25000, "subscribe");
        add(`    готово за ${Math.round((Date.now() - t0) / 100) / 10} с: ${host(sub.endpoint)}`);
      }

      const save = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscription: sub.toJSON(), topics: { expiring: true, menu: true } }) });
      add(`11. Сохранение на сервере: ${save.status} ${save.ok ? "" : await save.text()}`);

      const test = await fetch("/api/push/test", { method: "POST" });
      add(`12. Тестовое уведомление: ${test.status} ${(await test.text()).slice(0, 200)}`);
      add(test.ok ? "ГОТОВО: уведомление должно прийти через несколько секунд." : "СТОП: см. строку 12.");
    } catch (e) {
      add(`ОШИБКА: ${(e as Error).name}: ${(e as Error).message}`);
    } finally {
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
    add(`Сброшено регистраций: ${regs.length}. Закройте приложение, откройте снова и запустите проверку.`);
  };

  return (
    <>
      <PageHeader title="Диагностика уведомлений" description="Нажмите «Запустить» и пришлите скриншот журнала." />
      <div className="flex flex-wrap gap-2">
        <Button onClick={run} disabled={running}>
          <Play /> {running ? "Проверяем…" : "Запустить"}
        </Button>
        <Button variant="outline" onClick={reset} disabled={running}>
          <RotateCcw /> Сбросить службы
        </Button>
        <Button
          variant="ghost"
          onClick={() => navigator.clipboard?.writeText(log.join("\n")).then(() => toast.success("Журнал скопирован"))}
          disabled={!log.length}
        >
          <Copy /> Копировать
        </Button>
      </div>
      <pre className="mt-4 min-h-40 overflow-x-auto whitespace-pre-wrap break-words rounded-2xl border bg-card p-3 text-[13px] leading-relaxed">{log.join("\n") || "Журнал пуст."}</pre>
    </>
  );
}
