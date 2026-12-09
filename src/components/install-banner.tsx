"use client";

import { Check, ChevronDown, Share, SquarePlus, X } from "lucide-react";
import * as React from "react";
import { BrandMark } from "@/components/brand-mark";
import { InstallSteps } from "@/components/install-steps";
import { type InstallEnv, needsInstallBanner, readInstallEnv } from "@/lib/install-env";
import { cn } from "@/lib/utils";

const KEY = "smart-cart-install-hidden";

/** Один раз за визит читает, где открыт сайт. На сервере и при первой отрисовке null: иначе страница расходилась бы с серверной. */
export function useInstallEnv(): InstallEnv | null {
  const [env, setEnv] = React.useState<InstallEnv | null>(null);
  React.useEffect(() => {
    setEnv(readInstallEnv());
  }, []);
  return env;
}

/**
 * Подсказка в самом начале главной страницы: «Поставьте на экран „Домой“». Видна только на iPhone и iPad,
 * пока сайт не открыт как приложение с рабочего стола. Крестик прячет её насовсем (инструкция остаётся в «Как пользоваться»).
 */
export function InstallBanner() {
  const env = useInstallEnv();
  const [hidden, setHidden] = React.useState(true);
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    try {
      setHidden(localStorage.getItem(KEY) === "1");
    } catch {
      setHidden(false);
    }
  }, []);
  if (!needsInstallBanner(env) || hidden) return null;

  return (
    <section aria-label="Как поставить Самобранку на экран «Домой»" className="rounded-2xl border border-primary/30 bg-primary-soft p-4">
      <div className="flex items-start gap-3">
        <BrandMark size={44} className="mt-0.5" />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg leading-tight text-brand">Поставьте Самобранку на экран «Домой»</h2>
          <p className="mt-1 text-sm leading-relaxed text-foreground/80">
            Тогда значок появится на рабочем столе, как у обычного приложения, а сайт будет открываться сразу, без адресной строки.
          </p>
        </div>
        <button
          type="button"
          aria-label="Скрыть подсказку"
          className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-black/5"
          onClick={() => {
            setHidden(true);
            try {
              localStorage.setItem(KEY, "1");
            } catch {}
          }}
        >
          <X className="size-4" />
        </button>
      </div>

      <ol className="mt-3 flex flex-wrap gap-2 text-sm font-medium" aria-label="Коротко">
        {[
          { icon: <Share className="size-4 text-brand" />, label: "«Поделиться»" },
          { icon: <SquarePlus className="size-4 text-brand" />, label: "«На экран “Домой”»" },
          { icon: <Check className="size-4 text-brand" />, label: "«Добавить»" },
        ].map((x, k) => (
          <li key={k} className="inline-flex items-center gap-1.5 rounded-full bg-card py-1.5 pl-2 pr-3">
            <span className="grid size-5 place-items-center rounded-full bg-primary text-[11px] text-primary-foreground">{k + 1}</span>
            {x.icon}
            {x.label}
          </li>
        ))}
      </ol>

      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="press mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg text-sm font-semibold text-brand"
      >
        {open ? "Свернуть" : "Показать по шагам, с картинками"}
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
      </button>
      {open && <InstallSteps safari={env?.safari ?? null} className="mt-3 border-t border-primary/20 pt-4" />}
    </section>
  );
}
