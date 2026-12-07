"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { effectiveBudget } from "@/domain/scaling";
import type { MenuPlan } from "@/domain/types";
import { formatMoney } from "@/domain/units";
import type { BasketView } from "@/lib/basket-view";
import { cn } from "@/lib/utils";

/** Бюджет против суммы покупки: одна крупная цифра, тонкая шкала и тихие подробности. */
export function BudgetSummary({ plan, view }: { plan: MenuPlan; view: BasketView; compact?: boolean }) {
  const budget = effectiveBudget(plan.settings);
  const total = view.totals.grandTotal;
  const over = total > budget;
  const pct = budget > 0 ? Math.min(100, (total / budget) * 100) : 100;
  return (
    <div className="rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <div className="text-xs text-muted-foreground">Сумма покупки с учётом упаковок</div>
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
      {view.totals.unavailableCount > 0 && <p className="mt-3 text-sm text-warning">{view.totals.unavailableCount} продукт(ов) нет в выбранных магазинах — они не учтены в сумме.</p>}
    </div>
  );
}
