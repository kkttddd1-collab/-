"use client";

import { Check, ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Smartphone, Timer, X } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import { WithCatalog } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { checkRecipe } from "@/domain/filters";
import { deductFromPantry } from "@/domain/pantry-ops";
import type { CatalogIndex } from "@/domain/pricing";
import { familyServings, scaleIngredients } from "@/domain/scaling";
import { formatQty } from "@/domain/units";
import { StepVisual } from "@/components/recipes/step-visual";
import { COLORS } from "@/lib/dish-logic";
import { detectActions, detectTemperature, ingredientsInStep } from "@/lib/step-action";
import { findTimers, formatClock } from "@/lib/timers";
import { useWakeLock } from "@/lib/use-wake-lock";
import { playAlarmViaPlayer, startKeepAlive, stopKeepAlive } from "@/lib/keep-alive-audio";
import { askNotifyPermission, notifyPermission, notifyTimerDone } from "@/lib/timer-notify";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app-store";

interface RunTimer {
  id: string;
  label: string;
  step: number;
  total: number;
  /** Оставшееся время, секунд (когда на паузе) */
  remaining: number;
  /** Момент окончания, мс (когда идёт) */
  endsAt: number | null;
  done: boolean;
}

let audioCtx: AudioContext | null = null;

/** Один общий звуковой контекст: на iPhone он оживает только если создан и «разбужен» нажатием кнопки. */
function sharedCtx(): AudioContext | null {
  try {
    if (!audioCtx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtx = new AC();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

/** Запасной сигнал через Web Audio (если плеер не смог играть). */
function beepFallback() {
  try {
    const ctx = sharedCtx();
    if (!ctx) return;
    void ctx.resume();
    [0, 0.35, 0.7].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.28);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.3);
    });
  } catch {
    /* звук недоступен — остаётся уведомление на экране */
  }
}

/** Сигнал таймера: сначала через плеер (его мы запустили нажатием), если не вышло — через Web Audio; плюс вибрация. */
function beep() {
  navigator.vibrate?.([300, 150, 300, 150, 300]);
  void playAlarmViaPlayer().then((ok) => {
    if (!ok) beepFallback();
  });
}

function CookView({ index, id }: { index: CatalogIndex; id: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const settings = useApp((s) => s.settings);
  const pantry = useApp((s) => s.pantry);
  const setPantry = useApp((s) => s.setPantry);
  const recipe = index.recipes.get(id);
  const servings = Number(params.get("s")) || Math.max(1, familyServings(settings));

  const [step, setStep] = React.useState(0);
  const [timers, setTimers] = React.useState<RunTimer[]>([]);
  const [now, setNow] = React.useState(() => Date.now());
  const [showIngredients, setShowIngredients] = React.useState(false);
  const [finished, setFinished] = React.useState(false);
  const wake = useWakeLock(!finished);
  const [notifyState, setNotifyState] = React.useState<ReturnType<typeof notifyPermission>>("default");
  React.useEffect(() => setNotifyState(notifyPermission()), []);

  // Тик раз в секунду; завершение таймера — сигнал и уведомление.
  React.useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    // Вернулись в приложение — сразу проверяем таймеры, не дожидаясь следующего тика.
    const onVisible = () => setNow(Date.now());
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  React.useEffect(() => {
    setTimers((list) => {
      let changed = false;
      const next = list.map((tm) => {
        if (tm.endsAt && !tm.done && tm.endsAt <= now) {
          changed = true;
          beep();
          toast.success(`Таймер вышел: ${tm.label} (шаг ${tm.step + 1})`, { duration: 15000 });
          // Приложение свёрнуто — показываем системное уведомление.
          if (document.hidden) void notifyTimerDone("Таймер вышел", `${tm.label}, шаг ${tm.step + 1}: ${recipe?.name ?? ""}`.trim(), `${window.location.pathname}${window.location.search}`);
          return { ...tm, done: true, endsAt: null, remaining: 0 };
        }
        return tm;
      });
      return changed ? next : list;
    });
  }, [now, recipe?.name]);

  // Нет идущих таймеров — тихая дорожка больше не нужна (и при выходе со страницы тоже).
  const anyRunning = timers.some((tm) => tm.endsAt && !tm.done);
  React.useEffect(() => {
    if (!anyRunning) stopKeepAlive();
  }, [anyRunning]);
  React.useEffect(() => stopKeepAlive, []);

  if (!recipe) {
    return (
      <div className="fixed inset-0 z-50 grid place-items-center bg-background p-6 text-center">
        <div>
          <p className="font-medium">Рецепт не найден</p>
          <Button asChild className="mt-3">
            <Link href="/recipes">К рецептам</Link>
          </Button>
        </div>
      </div>
    );
  }

  const steps = recipe.steps.length ? recipe.steps : ["Приготовьте по своему вкусу."];
  const found = findTimers(steps[step]);
  const actions = detectActions(steps[step]);
  const temp = detectTemperature(steps[step]);
  const check = checkRecipe(recipe, { ...settings, maxTime: null }, index.products);
  const scaled = scaleIngredients(recipe, servings, check.overrides);
  const named = scaled.map((i) => {
    const prod = index.products.get(i.productId);
    return { productId: i.productId, name: prod?.name ?? i.productId, qty: prod ? formatQty(i.amount, prod.unit) : String(i.amount) };
  });
  const stepIngredients = ingredientsInStep(steps[step], named);
  // Цвета на картинке — продукты этого шага, а если они не названы — основные продукты блюда.
  const stepColors = (stepIngredients.length ? stepIngredients.map((i) => ({ productId: i.productId, amount: 1 })) : recipe.ingredients)
    .map((i) => COLORS[i.productId]?.[0])
    .filter((c): c is string => !!c)
    .slice(0, 4);
  const remainingOf = (tm: RunTimer) => (tm.endsAt ? Math.max(0, Math.ceil((tm.endsAt - now) / 1000)) : tm.remaining);

  const startTimer = (label: string, seconds: number) => {
    beepPrime();
    startKeepAlive();
    void askNotifyPermission().then(() => setNotifyState(notifyPermission()));
    // На один шаг достаточно одного таймера: повторное нажатие (в том числе двойной тап) второй не создаёт
    setTimers((l) => (l.some((tm) => tm.step === step) ? l : [...l, { id: `${Date.now()}_${l.length}`, label, step, total: seconds, remaining: seconds, endsAt: Date.now() + seconds * 1000, done: false }]));
  };
  const toggleTimer = (tid: string) => {
    startKeepAlive();
    setTimers((l) =>
      l.map((tm) => {
        if (tm.id !== tid) return tm;
        if (tm.endsAt) return { ...tm, remaining: remainingOf(tm), endsAt: null };
        return { ...tm, endsAt: Date.now() + tm.remaining * 1000, done: false };
      }),
    );
  };
  const resetTimer = (tid: string) => setTimers((l) => l.map((tm) => (tm.id === tid ? { ...tm, remaining: tm.total, endsAt: null, done: false } : tm)));
  const removeTimer = (tid: string) => setTimers((l) => l.filter((tm) => tm.id !== tid));

  const finish = () => {
    const { pantry: next, deducted } = deductFromPantry(pantry, scaled);
    if (deducted.length) setPantry(next);
    setFinished(true);
    toast.success(deducted.length ? `Приятного аппетита. Из холодильника списано продуктов: ${deducted.length}` : "Приятного аппетита");
  };

  if (finished) {
    return (
      <div className="fixed inset-0 z-50 grid place-items-center bg-background p-6 text-center">
        <div className="max-w-sm">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-success-soft text-success">
            <Check className="size-8" />
          </span>
          <h1 className="mt-4 text-2xl font-medium">Готово</h1>
          <p className="mt-1 text-muted-foreground">«{recipe.name}» приготовлено. Использованные продукты списаны из холодильника.</p>
          <div className="mt-5 flex flex-col gap-2">
            <Button asChild>
              <Link href="/menu">Моё меню</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/recipes/${recipe.id}`}>К рецепту</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const last = step === steps.length - 1;
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background" role="dialog" aria-label={`Готовим: ${recipe.name}`}>
      <header className="flex items-center gap-3 border-b px-4 py-3" style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}>
        <Button variant="ghost" size="icon" aria-label="Закрыть режим готовки" onClick={() => router.push(`/recipes/${recipe.id}`)}>
          <X />
        </Button>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{recipe.name}</div>
          <div className="text-xs text-muted-foreground">
            Шаг {step + 1} из {steps.length} · {servings.toLocaleString("ru-RU")} порц.
          </div>
        </div>
        <Button variant="soft" size="sm" onClick={() => setShowIngredients(true)}>
          Продукты
        </Button>
      </header>
      <div className="h-1 bg-muted" role="progressbar" aria-label="Шаг рецепта" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={steps.length}>
        <div className="h-full bg-primary transition-all" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
      </div>

      <main className="flex-1 overflow-y-auto px-5 py-6">
        <div className="mx-auto max-w-xl">
          <span className="grid size-10 place-items-center rounded-full bg-primary text-lg font-medium text-primary-foreground">{step + 1}</span>
          <div key={step} className="fade-in mt-4">
            <StepVisual actions={actions} colors={stepColors} temp={temp} dish={recipe} />
          </div>
          <p className="font-display mt-4 text-2xl leading-snug sm:text-3xl">{steps[step]}</p>

          {stepIngredients.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Продукты на этом шаге">
              {stepIngredients.map((i) => (
                <li key={i.productId} className="inline-flex items-center gap-2 rounded-[10px] border bg-card px-3 py-1.5 text-sm">
                  <span className="size-3 rounded-full" style={{ background: COLORS[i.productId]?.[0] ?? "#bbb" }} aria-hidden />
                  {i.name} <b className="tabular">{i.qty}</b>
                </li>
              ))}
            </ul>
          )}

          {found.length > 0 && timers.some((tm) => tm.step === step) && <p className="mt-6 text-sm text-muted-foreground">Таймер для этого шага запущен: он внизу. Его можно поставить на паузу, сбросить или убрать.</p>}
          {found.length > 0 && !timers.some((tm) => tm.step === step) && (
            <div className="mt-6 flex flex-wrap gap-2">
              {found.map((t) => (
                <Button key={t.seconds} variant="outline" size="lg" onClick={() => startTimer(t.label, t.seconds)}>
                  <Timer /> Таймер: {t.label}
                </Button>
              ))}
            </div>
          )}
          {step + 1 < steps.length && <p className="mt-8 border-t pt-4 text-sm text-muted-foreground">Дальше: {steps[step + 1]}</p>}
        </div>
      </main>

      {timers.length > 0 && (
        <ul className="max-h-40 space-y-2 overflow-y-auto border-t bg-muted/50 px-4 py-2" aria-label="Таймеры">
          {timers.map((tm) => {
            const left = remainingOf(tm);
            return (
              <li key={tm.id} className={cn("flex items-center gap-3 rounded-xl border bg-card px-3 py-2", tm.done && "border-primary bg-primary-soft")}>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs text-muted-foreground">
                    Шаг {tm.step + 1} · {tm.label}
                  </div>
                  <div className={cn("text-xl font-medium tabular", tm.done && "text-success")}>{tm.done ? "Готово" : formatClock(left)}</div>
                </div>
                {!tm.done && (
                  <Button size="icon" variant="outline" aria-label={tm.endsAt ? "Пауза" : "Продолжить"} onClick={() => toggleTimer(tm.id)}>
                    {tm.endsAt ? <Pause /> : <Play />}
                  </Button>
                )}
                <Button size="icon" variant="ghost" aria-label="Сбросить таймер" onClick={() => resetTimer(tm.id)}>
                  <RotateCcw />
                </Button>
                <Button size="icon" variant="ghost" aria-label="Убрать таймер" onClick={() => removeTimer(tm.id)}>
                  <X />
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <footer className="border-t bg-card px-4 py-3" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <Button variant="outline" size="lg" className="h-14 flex-1" onClick={() => setStep((s) => s - 1)} disabled={step === 0}>
            <ChevronLeft /> Назад
          </Button>
          {last ? (
            <Button size="lg" className="h-14 flex-[2]" onClick={finish}>
              <Check /> Приготовил
            </Button>
          ) : (
            <Button size="lg" className="h-14 flex-[2]" onClick={() => setStep((s) => s + 1)}>
              Дальше <ChevronRight />
            </Button>
          )}
        </div>
        {wake.supported && (
          <p className="mt-2 flex items-center justify-center gap-1 text-[11px] text-muted-foreground">
            <Smartphone className="size-3" /> {wake.on ? "Экран не погаснет" : "Экран может погаснуть"}
          </p>
        )}
        {timers.length > 0 && (
          <p className="mt-1 text-center text-[11px] text-muted-foreground">
            {notifyState === "granted"
              ? "Если свернёте приложение, когда таймер выйдет, придёт уведомление. Не закрывайте вкладку."
              : notifyState === "denied"
                ? "Уведомления запрещены в настройках браузера: вне приложения сработает только звук."
                : notifyState === "unsupported"
                  ? "Этот браузер не умеет показывать уведомления: оставайтесь в приложении, чтобы услышать звук."
                  : "Разрешите уведомления, чтобы узнать о готовности, когда приложение свёрнуто."}
          </p>
        )}
      </footer>

      <Dialog open={showIngredients} onOpenChange={setShowIngredients}>
        <DialogContent title="Продукты" description={`На ${servings.toLocaleString("ru-RU")} порц.`}>
          <ul className="divide-y rounded-xl border">
            {scaled.map((ing) => {
              const p = index.products.get(ing.productId);
              return (
                <li key={ing.productId} className="flex justify-between gap-3 px-3 py-2 text-sm">
                  <span>{p?.name ?? ing.productId}</span>
                  <span className="font-medium tabular">{p ? formatQty(ing.amount, p.unit) : ing.amount}</span>
                </li>
              );
            })}
          </ul>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Первый тап по таймеру «разблокирует» звук в браузерах, где он разрешён только после касания. */
function beepPrime() {
  const ctx = sharedCtx();
  if (ctx) void ctx.resume().catch(() => {});
}

export default function CookModePage() {
  const { id } = useParams<{ id: string }>();
  return (
    <React.Suspense>
      <WithCatalog>{(index) => <CookView index={index} id={decodeURIComponent(id)} />}</WithCatalog>
    </React.Suspense>
  );
}
