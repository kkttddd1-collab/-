"use client";

import { AlertTriangle, CalendarDays } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { toast } from "sonner";
import { WithCatalog } from "@/components/common";
import { PageHeader } from "@/components/layout/app-shell";
import { menuShareText } from "@/domain/share-text";
import { shareText } from "@/lib/share";
import { AddDishDialog } from "@/components/menu/add-dish-dialog";
import { BudgetSummary } from "@/components/menu/budget-summary";
import { DishCard, dayTitle } from "@/components/menu/dish-card";
import { Button, ButtonArt } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/primitives";
import { planPurchaseCost, regenerateDay } from "@/domain/generator";
import { scalePortions } from "@/domain/plan-ops";
import { entryView, recipeWithCustom } from "@/domain/entry-custom";
import { dayTotals } from "@/domain/nutrition-goal";
import { dishCost, type CatalogIndex } from "@/domain/pricing";
import type { MenuPlan } from "@/domain/types";
import { formatMoney } from "@/domain/units";
import { computeBasketView } from "@/lib/basket-view";
import { cn, plural } from "@/lib/utils";
import { useApp } from "@/store/app-store";

/** Общий ориентир суточной калорийности взрослого, если своя цель не задана. */
const REF_KCAL = 1800;

function MenuView({ index, plan }: { index: CatalogIndex; plan: MenuPlan }) {
  const shopping = useApp((s) => s.shopping);
  const pantry = useApp((s) => s.pantry);
  const favorites = useApp((s) => s.favorites);
  const updatePlan = useApp((s) => s.updatePlan);
  const [day, setDay] = React.useState(0);
  const [adding, setAdding] = React.useState(false);
  const view = React.useMemo(() => computeBasketView(index, plan, pantry, shopping), [index, plan, pantry, shopping]);
  const current = plan.days[Math.min(day, plan.days.length - 1)];

  const dayStats = (d: MenuPlan["days"][number]) => {
    let cost = 0;
    let kcal = 0;
    for (const e of d.entries) {
      const r = index.recipes.get(e.recipeId);
      if (!r) continue;
      const v = entryView(r, e, dishCost(index, r, e.servings, plan.settings.storeIds, { ...plan.productOverrides, ...e.overrides }));
      cost += v.cost;
      kcal += v.kcal;
    }
    return { cost, kcal };
  };
  const stats = dayStats(current);
  const goal = plan.settings.nutrition;
  const totals = dayTotals(
    current.entries.flatMap((e) => {
      const r = index.recipes.get(e.recipeId);
      return r ? [recipeWithCustom(r, e)] : [];
    }),
    plan.settings.adultPortion,
  );

  // Ориентир калорий: своя цель или общий ориентир для взрослого. Среднее по дням — чтобы увидеть, хватает ли еды всему меню.
  const target = goal?.kcal ?? REF_KCAL;
  const avgKcal = Math.round(
    plan.days.reduce(
      (a, d) =>
        a +
        dayTotals(
          d.entries.flatMap((e) => {
            const r = index.recipes.get(e.recipeId);
            return r ? [recipeWithCustom(r, e)] : [];
          }),
          plan.settings.adultPortion,
        ).kcal,
      0,
    ) / Math.max(1, plan.days.length),
  );
  const lacking = avgKcal > 0 && avgKcal < target * 0.85;
  const factor = lacking ? Math.min(2 / plan.settings.adultPortion, target / avgKcal) : 1;
  const scaled = lacking ? scalePortions(plan, factor) : null;
  const extraCost = scaled ? Math.max(0, Math.round(planPurchaseCost(scaled, index, pantry) - planPurchaseCost(plan, index, pantry))) : 0;

  return (
    <>
      <PageHeader
        title="Моё меню"
        description={`${plan.days.length} ${plural(plan.days.length, "день", "дня", "дней")} · создано ${new Date(plan.createdAt).toLocaleDateString("ru-RU")}`}
        actions={
          <div className="grid w-full grid-cols-2 gap-2.5 max-[350px]:grid-cols-1 sm:w-[24rem] xl:flex xl:w-auto xl:flex-wrap">
            <Button asChild className="w-full px-3 xl:w-auto xl:px-4">
              <Link href="/shopping">
                <ButtonArt name="list" /> Список покупок
              </Link>
            </Button>
            <Button variant="outline" asChild className="w-full px-3 xl:w-auto xl:px-4">
              <Link href="/planner">
                <ButtonArt name="planner" /> Новое меню
              </Link>
            </Button>
            <Button variant="outline" className="w-full px-3 xl:w-auto xl:px-4" onClick={() => shareText("Меню", menuShareText(plan, (id) => index.recipes.get(id)?.name))}>
              <ButtonArt name="share" /> Поделиться
            </Button>
            <Button
              variant="danger"
              className="w-full px-3 xl:w-auto xl:px-4"
              onClick={async () => {
                if (!confirm("Удалить это меню и список покупок? Вернуть их будет нельзя.")) return;
                // Меню автоматически сохраняется в историю аккаунта — убираем и оттуда, иначе оно вернётся.
                try {
                  const list = (await (await fetch("/api/me/plans")).json()) as { plans?: { id: string }[] };
                  const row = list.plans?.find((r) => r.id.endsWith(`__${plan.id}`));
                  if (row) await fetch(`/api/me/plans/${encodeURIComponent(row.id)}`, { method: "DELETE" });
                } catch {
                  /* гость — истории на сервере нет */
                }
                useApp.getState().removeHistory(plan.id);
                useApp.getState().clearPlan();
                toast.success("Меню удалено");
              }}
            >
              <ButtonArt name="trash" /> Удалить
            </Button>
          </div>
        }
      />

      {plan.warnings.length > 0 && (
        <div className="mb-4 space-y-2">
          {plan.warnings.map((w) => (
            <div key={w} className="flex gap-2 rounded-xl bg-warning-soft px-3 py-2.5 text-sm text-warning">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              {w}
            </div>
          ))}
        </div>
      )}

      <BudgetSummary plan={plan} view={view} />

      <div className="sticky top-12 z-20 -mx-4 mt-6 border-b bg-background/95 px-4 backdrop-blur lg:top-[38px] lg:mx-0 lg:px-0">
        <div className="flex gap-1 overflow-x-auto overflow-y-hidden overscroll-x-contain scrollbar-none" role="tablist" aria-label="Дни">
          {plan.days.map((d) => {
            const t = dayTitle(d.index);
            const active = d.index === current.index;
            return (
              <button
                key={d.index}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setDay(d.index)}
                className={cn(
                  "relative flex shrink-0 cursor-pointer flex-col items-center px-3 py-2 text-xs transition-colors",
                  active ? "text-foreground after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span className={cn("text-sm", active && "font-medium")}>День {d.index + 1}</span>
                <span className="text-muted-foreground">{t.short}</span>
              </button>
            );
          })}
        </div>
      </div>

      <section role="tabpanel" aria-label={`День ${current.index + 1}`} className="mt-3">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl leading-8 first-letter:uppercase">{dayTitle(current.index).long}</h2>
            <p className="text-sm text-muted-foreground">
              ≈ {formatMoney(stats.cost)} · {stats.kcal} ккал на человека
            </p>
          </div>
          <div className="grid w-full grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-2.5 max-[350px]:grid-cols-1 sm:flex sm:w-auto">
            <Button
              variant="outline"
              size="sm"
              className="w-full px-2.5 sm:w-auto sm:px-3"
              onClick={() => {
                updatePlan((p) => regenerateDay(p, current.index, index, { favorites, pantry, seed: Date.now() }));
                toast.success(`День ${current.index + 1} обновлён, корзина пересчитана`);
              }}
            >
              <ButtonArt name="refresh" /> Перегенерировать день
            </Button>
            <Button size="sm" className="w-full px-2.5 sm:w-auto sm:px-3" onClick={() => setAdding(true)}>
              <ButtonArt name="add" /> Добавить блюдо
            </Button>
          </div>
        </div>
        {current.entries.length > 0 && (
          <div className="mb-3 rounded-2xl border bg-card p-3" aria-label="Питание за день">
            {(
              [
                ["Калории", totals.kcal, target, "ккал"],
                ...(goal ? ([["Белок", totals.protein, goal.proteinG, "г"]] as const) : []),
              ] as const
            ).map(([label, value, target, unit]) => {
              const pct = Math.min(100, (value / target) * 100);
              const off = value < target * 0.85 ? "мало" : value > target * 1.15 && label === "Калории" ? "много" : "";
              return (
                <div key={label} className="mb-2 last:mb-0">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">{label} на взрослого</span>
                    <span className="tabular">
                      <b>{value}</b> / {target} {unit} {off && <span className="text-warning">· {off}</span>}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className={`bar-fill h-full rounded-full ${off ? "bg-accent" : "bg-primary"}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
            <p className="mt-1 text-[11px] text-muted-foreground">
              Б {totals.protein} · Ж {totals.fat} · У {totals.carbs} г за день
              {!goal && ` · ориентир ${REF_KCAL} ккал для взрослого, свою норму можно задать в «Составить меню»`}
            </p>
            {lacking && scaled && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-warning-soft px-3 py-2 text-xs">
                <span>
                  В среднем за день меню даёт {avgKcal} ккал из {target}. Можно увеличить порции до ×{scaled.settings.adultPortion.toLocaleString("ru-RU")}
                  {extraCost > 0 ? `, покупка вырастет примерно на ${formatMoney(extraCost)}` : ""}.
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    updatePlan((p) => scalePortions(p, factor));
                    toast.success("Порции увеличены, список покупок пересчитан");
                  }}
                >
                  Подогнать порции
                </Button>
              </div>
            )}
          </div>
        )}
        {current.entries.length === 0 ? (
          <EmptyState icon={<CalendarDays />} title="В этом дне нет блюд" text="Добавьте блюдо или перегенерируйте день." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {current.entries.map((e) => (
              <DishCard key={e.id} entry={e} plan={plan} index={index} dayIndex={current.index} />
            ))}
          </div>
        )}
      </section>
      <AddDishDialog plan={plan} dayIndex={current.index} index={index} open={adding} onOpenChange={setAdding} />
    </>
  );
}

export default function MenuPage() {
  const plan = useApp((s) => s.plan);
  return (
    <WithCatalog>
      {(index) =>
        plan ? (
          <MenuView index={index} plan={plan} />
        ) : (
          <>
            <PageHeader title="Моё меню" />
            <EmptyState
              icon={<CalendarDays />}
              title="Меню ещё не составлено"
              text="Укажите бюджет, магазин и предпочтения — система подберёт блюда на неделю и соберёт список покупок."
              action={
                <Button asChild>
                  <Link href="/planner">
                    <ButtonArt name="planner" /> Составить меню
                  </Link>
                </Button>
              }
            />
          </>
        )
      }
    </WithCatalog>
  );
}
