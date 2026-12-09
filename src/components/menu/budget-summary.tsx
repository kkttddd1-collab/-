"use client";

import { AlertTriangle, CheckCircle2, Pencil } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/primitives";
import { effectiveBudget } from "@/domain/scaling";
import type { MenuPlan } from "@/domain/types";
import { formatMoney } from "@/domain/units";
import { SPENT_KEY, type BasketView } from "@/lib/basket-view";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app-store";

/** Поле «Потратил по чеку»: человек сам указывает итог, если купил дешевле или дороже, чем посчитало приложение. */
function SpentEditor({ spent, calculated }: { spent: number | null; calculated: number }) {
  const setShopping = useApp((st) => st.setShopping);
  const [open, setOpen] = React.useState(false);
  const [text, setText] = React.useState("");
  const save = () => {
    const v = Number(text.replace(/\s/g, "").replace(",", "."));
    if (!Number.isFinite(v) || v < 0 || v > 10_000_000) return;
    setShopping((st) => ({ ...st, overrides: { ...st.overrides, [SPENT_KEY]: { price: Math.round(v * 100) / 100 } } }));
    setOpen(false);
  };
  const reset = () => {
    setShopping((st) => {
      const { [SPENT_KEY]: _drop, ...rest } = st.overrides;
      return { ...st, overrides: rest };
    });
    setOpen(false);
  };
  if (!open)
    return (
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        {spent !== null && <span className="text-muted-foreground">По расчёту было {formatMoney(calculated)}</span>}
        <button
          type="button"
          className="inline-flex cursor-pointer items-center gap-1 text-brand hover:underline"
          onClick={() => {
            setText(String(spent ?? Math.round(calculated)));
            setOpen(true);
          }}
        >
          <Pencil className="size-3.5" /> {spent !== null ? "Изменить сумму" : "Указать, сколько потратил"}
        </button>
        {spent !== null && (
          <button type="button" className="cursor-pointer text-muted-foreground hover:underline" onClick={reset}>
            Вернуть расчёт
          </button>
        )}
      </div>
    );
  return (
    <div className="mt-3 space-y-2">
      <label htmlFor="spent-total" className="text-xs text-muted-foreground">
        Сколько вы потратили по чекам, ₽
      </label>
      <div className="flex gap-2">
        <Input id="spent-total" inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} className="h-10" />
        <Button size="sm" onClick={save}>
          Сохранить
        </Button>
        <Button size="sm" variant="outline" onClick={() => setOpen(false)}>
          Отмена
        </Button>
      </div>
    </div>
  );
}

/** Бюджет против суммы покупки: одна крупная цифра, тонкая шкала и тихие подробности. */
export function BudgetSummary({ plan, view }: { plan: MenuPlan; view: BasketView; compact?: boolean }) {
  const budget = effectiveBudget(plan.settings);
  const calculated = view.totals.grandTotal;
  const spent = view.spent;
  const total = spent ?? calculated;
  const over = total > budget;
  const pct = budget > 0 ? Math.min(100, (total / budget) * 100) : 100;
  return (
    <div className="rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <div className="text-xs text-muted-foreground">{spent !== null ? "Потрачено (вы указали)" : "Сумма покупки с учётом упаковок"}</div>
          <div className={cn("font-display text-[32px] leading-10 tabular", over && "text-danger")}>{formatMoney(total)}</div>
        </div>
        <div className="text-right text-sm text-muted-foreground">
          из <span className="tabular text-foreground">{formatMoney(budget)}</span>
        </div>
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Использование бюджета">
        <div className={cn("bar-fill h-full rounded-full transition-[width]", over ? "bg-danger" : "bg-primary")} style={{ width: `${pct}%` }} />
      </div>
      <div className={cn("mt-3 flex items-center gap-1.5 text-sm", over ? "text-danger" : "text-success")}>
        {over ? <AlertTriangle className="size-4" /> : <CheckCircle2 className="size-4" />}
        {over ? `Превышение бюджета на ${formatMoney(total - budget)}` : `В бюджете, остаётся ${formatMoney(budget - total)}`}
      </div>
      <SpentEditor spent={spent} calculated={calculated} />
      <dl className="mt-4 grid grid-cols-2 gap-4 border-t pt-4 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Уйдёт в блюда</dt>
          <dd className="tabular">{formatMoney(view.totals.usedCost)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Останется продуктов на будущее</dt>
          <dd className="tabular">{formatMoney(view.totals.leftoverValue)}</dd>
        </div>
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">
        Цены примерные: ориентир по данным магазинов, а не цена с кассы. Свою цену можно указать у каждой покупки в списке.{" "}
        <Link href="/stores" className="underline underline-offset-2">
          Подробнее
        </Link>
      </p>
      {view.totals.unavailableCount > 0 && <p className="mt-3 text-sm text-warning">{view.totals.unavailableCount} продукт(ов) нет в выбранных магазинах — они не учтены в сумме.</p>}
    </div>
  );
}
