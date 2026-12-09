"use client";

import { usePathname } from "next/navigation";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { CONSENT_KEY, COOKIE_SETTINGS_EVENT, type Consent, fetchCounterId, parseConsent } from "@/lib/analytics";
import Link from "next/link";

function readConsent(): Consent | null {
  try {
    return parseConsent(localStorage.getItem(CONSENT_KEY));
  } catch {
    return null;
  }
}

function loadMetrika(id: number) {
  if (window.ym || document.getElementById("ym-tag")) return;
  // Очередь вызовов, которую подхватит загруженный скрипт Метрики (так же устроен её официальный код).
  const ym = function (...args: unknown[]) {
    (ym.a ??= []).push(args);
  } as ((id: number, method: string, ...args: unknown[]) => void) & { a?: unknown[] };
  window.ym = ym;
  window.__ymId = id;
  const s = document.createElement("script");
  s.id = "ym-tag";
  s.async = true;
  s.src = "https://mc.yandex.ru/metrika/tag.js";
  document.head.appendChild(s);
  // Без записи экрана и карты кликов: считаем только посещения и цели.
  ym(id, "init", { clickmap: false, trackLinks: true, accurateTrackBounce: true, webvisor: false });
}

/** Удаляет cookie Метрики при отказе (они начинаются с _ym). */
function clearMetrikaCookies() {
  for (const part of document.cookie.split(";")) {
    const name = part.split("=")[0]?.trim();
    if (name?.startsWith("_ym")) document.cookie = `${name}=; Max-Age=0; path=/`;
  }
}

/**
 * Баннер согласия на аналитику. Появляется, только если на сайте включён счётчик (YM_COUNTER_ID),
 * и до согласия Метрика не загружается. «Только необходимые» и «Принять» равноправны.
 */
export function CookieConsent() {
  const [id, setId] = React.useState<number | null>(null);
  const [consent, setConsent] = React.useState<Consent | null | undefined>(undefined);
  const [open, setOpen] = React.useState(false);
  const path = usePathname();
  const first = React.useRef(true);

  React.useEffect(() => {
    let alive = true;
    fetchCounterId().then((v) => {
      if (!alive || !v) return;
      setId(v);
      const c = readConsent();
      setConsent(c);
      setOpen(c === null);
      if (c === "all") loadMetrika(v);
    });
    const reopen = () => setOpen(true);
    window.addEventListener(COOKIE_SETTINGS_EVENT, reopen);
    return () => {
      alive = false;
      window.removeEventListener(COOKIE_SETTINGS_EVENT, reopen);
    };
  }, []);

  // Переходы между страницами внутри сайта считаются как просмотры.
  React.useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (id && consent === "all") window.ym?.(id, "hit", location.href);
  }, [path, id, consent]);

  if (!id || !open) return null;

  const choose = (c: Consent) => {
    const wasAll = readConsent() === "all";
    try {
      localStorage.setItem(CONSENT_KEY, c);
    } catch {
      /* без памяти браузера выбор действует до перезагрузки */
    }
    setConsent(c);
    setOpen(false);
    if (c === "all") loadMetrika(id);
    else if (wasAll) {
      clearMetrikaCookies();
      location.reload();
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Файлы cookie и аналитика"
      className="fixed inset-x-0 bottom-[calc(var(--bottom-nav-h,0px)+var(--fix-gap,0px)+0.5rem)] z-50 px-3 print:hidden lg:inset-x-auto lg:right-4 lg:bottom-4 lg:max-w-md lg:px-0"
    >
      <div className="rounded-2xl border bg-card p-4 shadow-lg">
        <p className="text-sm leading-relaxed">
          Мы используем Яндекс Метрику, чтобы понимать, какие страницы полезны. Она ставит файлы cookie и получает обезличенные данные о визите. Без вашего согласия счётчик не загружается.{" "}
          <Link href="/privacy#cookies" className="text-brand underline underline-offset-2">
            Подробнее
          </Link>
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={() => choose("necessary")}>
            Только необходимые
          </Button>
          <Button onClick={() => choose("all")}>Принять</Button>
        </div>
      </div>
    </div>
  );
}

/** Ссылка в подвале «Настройки cookie»: видна, только если на сайте включена аналитика. */
export function CookieSettingsLink() {
  const [on, setOn] = React.useState(false);
  React.useEffect(() => {
    let alive = true;
    fetchCounterId().then((v) => alive && setOn(!!v));
    return () => {
      alive = false;
    };
  }, []);
  if (!on) return null;
  return (
    <>
      {" · "}
      <button type="button" className="underline-offset-2 hover:underline" onClick={() => window.dispatchEvent(new Event(COOKIE_SETTINGS_EVENT))}>
        Настройки cookie
      </button>
    </>
  );
}
