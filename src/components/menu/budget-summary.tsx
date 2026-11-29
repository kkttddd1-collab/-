"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Stat } from "@/components/common";
import { effectiveBudget } from "@/domain/scaling";
import type { MenuPlan } from "@/domain/types";
import { formatMoney } from "@/domain/units";
import type { BasketView } from "@/lib/basket-view";
import { cn } from "@/lib/utils";

/** Бюджет против фактической суммы покупки (с упаковками) и стоимости использованных продуктов. */
export function BudgetSummary({ plan, view, compact }: { plan: MenuPlan; view: BasketView; compact?: boolean }) {
  const budget = effectiveBudget(plan.settings);
  const total = view.totals.grandTotal;
  const over = total > budget;
  const pct = budget > 0 ? Math.min(100, (total / budget) * 100) : 100;
  return (
    <div className="rounded-2xl border bg-card p-4 sm:p-5">
      <div className={cn("grid gap-4", compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-4")}>
        <Stat label="Бюджет" value={formatMoney(budget)} />
        <Stat label="Сумма покупки" value={formatMoney(total)} tone={over ? "danger" : "primary"} hint="с учётом упаковок" />
        <Stat label="Уйдёт в блюда" value={formatMoney(view.totals.usedCost)} hint="стоимость использованного" />
        <Stat label="Останется продуктов" value={formatMoney(view.totals.leftoverValue)} hint="на будущее" />
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Использование бюджета">
        <div className={cn("h-full rounded-full transition-all", over ? "bg-danger" : "bg-primary")} style={{ width: `${pct}%` }} />
      </div>
      <div className={cn("mt-2 flex items-center gap-1.5 text-sm", over ? "text-danger" : "text-primary")}>
        {over ? <AlertTriangle className="size-4" /> : <CheckCircle2 className="size-4" />}
        {over ? `Превышение бюджета на ${formatMoney(total - budget)}` : `В бюджете, остаётся ${formatMoney(budget - total)}`}
      </div>
      {view.totals.unavailableCount > 0 && (
        <p className="mt-2 text-sm text-warning">
          {view.totals.unavailableCount} продукт(ов) нет в выбранных магазинах — они не учтены в сумме.
        </p>
      )}
    </div>
  );
}
