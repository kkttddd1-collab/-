"use client";

import { Check, MapPin, X } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { CITIES, cityById, cityPricesDate, cityStoreCount, PRICES_ATTRIBUTION } from "@/data/cities";
import { useSyncStatus } from "@/components/providers/sync-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/primitives";
import { DEFAULT_CITY_ID } from "@/data/cities";
import { ruDate, useCityChosen, useCityId } from "@/lib/use-city";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app-store";
import { matchesQuery } from "@/lib/search-text";

/** Окно выбора города: от него зависят магазины и цены на всём сайте. */
export function CityPickerDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const current = useCityId();
  const setSettings = useApp((s) => s.setSettings);
  const [q, setQ] = React.useState("");
  const [guess, setGuess] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open || guess) return;
    let off = false;
    fetch("/api/geo")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { cityId: string | null } | null) => !off && j?.cityId && setGuess(j.cityId))
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [open, guess]);

  const pick = (id: string) => {
    onOpenChange(false);
    setQ("");
    if (id === current && useApp.getState().settings.cityId === id) return;
    setSettings({ cityId: id });
    toast.success(`Город: ${cityById(id).name}. Магазины и цены подстроены.`);
  };

  const list = CITIES.filter((c) => matchesQuery(c.name, q));
  const guessCity = guess && guess !== current ? cityById(guess) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Ваш город" description="От города зависят магазины и цены в меню, списке покупок и сравнении магазинов.">
        <div className="space-y-3">
          {guessCity && (
            <button type="button" onClick={() => pick(guessCity.id)} className="press flex w-full cursor-pointer items-center gap-2 rounded-xl border border-primary/40 bg-primary-soft px-3 py-2.5 text-left text-sm text-brand">
              <MapPin className="size-4 shrink-0" />
              <span>
                Похоже, вы в городе <b>{guessCity.name}</b> — выбрать
              </span>
            </button>
          )}
          {CITIES.length > 8 && <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Найти город" aria-label="Найти город" autoComplete="off" />}
          <ul className="grid gap-1.5 sm:grid-cols-2" role="listbox" aria-label="Города">
            {list.map((c) => {
              const on = c.id === current;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={on}
                    onClick={() => pick(c.id)}
                    className={cn(
                      "press flex w-full cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors",
                      on ? "border-primary/50 bg-primary-soft font-medium text-brand" : "border-border hover:border-primary/40 hover:bg-primary-soft/60",
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{c.name}</span>
                      <span className="block text-xs font-normal text-muted-foreground">{storesWord(cityStoreCount(c.id))}</span>
                    </span>
                    {on && <Check className="size-4 shrink-0" />}
                  </button>
                </li>
              );
            })}
            {!list.length && <li className="px-1 py-3 text-sm text-muted-foreground">Такого города пока нет. Мы добавляем города по мере сбора цен.</li>}
          </ul>
          <p className="text-xs text-muted-foreground">
            Цены — обычные, без акций, с сайта{" "}
            <a href={PRICES_ATTRIBUTION.url} target="_blank" rel="noopener noreferrer" className="underline">
              Шопоклик
            </a>{" "}
            на {ruDate(cityPricesDate(current))}; обновляются регулярно. Это ориентиры, на кассе цена может отличаться.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function storesWord(n: number) {
  const m10 = n % 10;
  const m100 = n % 100;
  const w = m10 === 1 && m100 !== 11 ? "магазин" : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? "магазина" : "магазинов";
  return `${n} ${w} с ценами`;
}

/** Кнопка в шапке: показывает текущий город и открывает выбор. */
export function CityButton({ className }: { className?: string }) {
  const [open, setOpen] = React.useState(false);
  const id = useCityId();
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Город: ${cityById(id).name}. Сменить город`}
        title="Сменить город"
        className={cn("press inline-flex h-11 min-w-10 max-w-[8.5rem] justify-center cursor-pointer items-center gap-1 rounded-xl px-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground sm:max-w-[12rem]", className)}
      >
        <MapPin className="size-[18px] shrink-0" strokeWidth={1.5} />
        <span className="hidden truncate min-[480px]:inline">{cityById(id).name}</span>
      </button>
      <CityPickerDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

/** Подпись источника цен — на каждом экране с ценами (условие бесплатных данных Шопоклика). */
export function PricesAttribution({ className }: { className?: string }) {
  const id = useCityId();
  return (
    <p className={cn("text-xs text-muted-foreground", className)}>
      <a href={PRICES_ATTRIBUTION.url} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
        {PRICES_ATTRIBUTION.text}
      </a>
      {" · "}
      {cityById(id).name}, на {ruDate(cityPricesDate(id))}
    </p>
  );
}

/** Блок «Ваш город» на страницах «Магазины» и «Профиль»: город, дата цен и кнопка смены. */
export function CityCard({ className }: { className?: string }) {
  const [open, setOpen] = React.useState(false);
  const id = useCityId();
  const city = cityById(id);
  return (
    <div className={cn("flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4", className)}>
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-brand">
        <MapPin className="size-5" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="font-medium">{city.name}</div>
        <div className="text-xs text-muted-foreground">
          {storesWord(cityStoreCount(id))} · цены на {ruDate(cityPricesDate(id))}
        </div>
      </div>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        Сменить город
      </Button>
      <CityPickerDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}

/** Показывается, пока человек не выбрал город: объясняет, чьи цены на экране. */
export function CityBanner() {
  const chosen = useCityChosen();
  const hydrated = useApp((s) => s.hydrated);
  const status = useSyncStatus((s) => s.status);
  const setSettings = useApp((s) => s.setSettings);
  const [open, setOpen] = React.useState(false);
  const [guess, setGuess] = React.useState<string | null>(null);
  const waiting = hydrated && status !== "loading" && !chosen;
  React.useEffect(() => {
    if (!waiting) return;
    let off = false;
    fetch("/api/geo")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { cityId: string | null } | null) => !off && j?.cityId && setGuess(j.cityId))
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [waiting]);
  if (!hydrated || status === "loading" || chosen) return null;
  const guessCity = guess && guess !== DEFAULT_CITY_ID ? cityById(guess) : null;
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-4 print:hidden sm:px-6 lg:px-10">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-primary/30 bg-primary-soft px-4 py-3 text-sm text-brand">
        <MapPin className="size-5 shrink-0" strokeWidth={1.75} />
        <p className="min-w-0 flex-1 basis-56">
          {guessCity ? (
            <>
              Похоже, вы в городе <b>{guessCity.name}</b>. Выберите его, и магазины с ценами подстроятся. Пока показаны цены города {cityById(DEFAULT_CITY_ID).name}.
            </>
          ) : (
            <>
              Сейчас показаны цены города <b>{cityById(DEFAULT_CITY_ID).name}</b>. Живёте в другом городе — выберите его, и магазины с ценами подстроятся.
            </>
          )}
        </p>
        <div className="flex items-center gap-2">
          {guessCity ? (
            <>
              <Button size="sm" onClick={() => setSettings({ cityId: guessCity.id })}>
                Да, {guessCity.name}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
                Другой
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={() => setOpen(true)}>
              Выбрать город
            </Button>
          )}
          <button type="button" aria-label="Оставить Воронеж" title="Оставить Воронеж" onClick={() => setSettings({ cityId: DEFAULT_CITY_ID })} className="press grid size-11 cursor-pointer place-items-center rounded-lg hover:bg-primary/10">
            <X className="size-4" />
          </button>
        </div>
      </div>
      <CityPickerDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}
