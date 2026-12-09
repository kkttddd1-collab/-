"use client";

import { GuestNotice } from "@/components/guest-notice";
import { InstallBanner } from "@/components/install-banner";
import { TourPrompt } from "@/components/onboarding/tour";
import { NavArt, type NavArtName } from "@/components/nav-art";
import { ArrowRight, CalendarDays, ListChecks, Wallet } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { RecipeImage, StoreDot, WithCatalog } from "@/components/common";
import { BudgetSummary } from "@/components/menu/budget-summary";
import { Button, ButtonArt } from "@/components/ui/button";
import { entryView } from "@/domain/entry-custom";
import { dishCost, type CatalogIndex } from "@/domain/pricing";
import { effectiveBudget } from "@/domain/scaling";
import { formatMoney } from "@/domain/units";
import { computeBasketView } from "@/lib/basket-view";
import { MEAL_LABELS } from "@/lib/labels";
import { plural } from "@/lib/utils";
import { useApp } from "@/store/app-store";

/** Пока меню нет: короткое обещание и одно действие. */
function EmptyHero() {
  const settings = useApp((s) => s.settings);
  const people = settings.adults + settings.children;
  return (
    <section className="rounded-2xl border bg-card px-5 py-8 sm:px-8 sm:py-12">
      <div className="max-w-xl">
        <h1 className="font-display text-[32px] leading-10 sm:text-5xl sm:leading-[56px]">Меню на неделю под ваш бюджет</h1>
        <p className="mt-4 text-muted-foreground sm:text-lg">Бюджет, магазины и что вы любите. На выходе рецепты, КБЖУ и список покупок с учётом фасовки.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button size="lg" asChild>
            <Link href="/planner">
              <ButtonArt name="planner" /> Составить меню
            </Link>
          </Button>
          <Button size="lg" variant="secondary" asChild>
            <Link href="/pantry">
              <ButtonArt name="fridge" /> Холодильник
            </Link>
          </Button>
        </div>
        <p className="mt-5 text-sm text-muted-foreground tabular">
          Сейчас: бюджет {formatMoney(effectiveBudget(settings))} на {settings.days} {plural(settings.days, "день", "дня", "дней")}, {people} {plural(people, "человек", "человека", "человек")}
        </p>
      </div>
    </section>
  );
}

/** Блюдо, которое ближе всего к текущему времени суток: завтрак, обед или ужин. */
function pickEntry<T extends { mealType: string }>(entries: T[]): T | undefined {
  const h = new Date().getHours();
  const want = h < 11 ? "breakfast" : h < 17 ? "lunch" : "dinner";
  return entries.find((e) => e.mealType === want) ?? entries[0];
}

function Today({ index }: { index: CatalogIndex }) {
  const plan = useApp((s) => s.plan)!;
  const shopping = useApp((s) => s.shopping);
  const pantry = useApp((s) => s.pantry);
  const view = React.useMemo(() => computeBasketView(index, plan, pantry, shopping), [index, plan, pantry, shopping]);
  const day = plan.days[0];
  const total = view.items.filter((i) => i.toBuy > 0).length + view.manual.length;
  const bought = view.items.filter((i) => i.toBuy > 0 && shopping.checked[i.productId]).length + view.manual.filter((m) => shopping.checked[m.id]).length;
  const people = plan.settings.adults + plan.settings.children;
  const featured = pickEntry(day.entries);
  const fr = featured ? index.recipes.get(featured.recipeId) : undefined;
  const fv = fr && featured ? entryView(fr, featured, 0) : undefined;
  const cost = (e: (typeof day.entries)[number]) => {
    const r = index.recipes.get(e.recipeId);
    return r ? entryView(r, e, dishCost(index, r, e.servings, plan.settings.storeIds, { ...plan.productOverrides, ...e.overrides })).cost : 0;
  };
  return (
    <div className="space-y-6">
      {fr && featured && (
        <section aria-label="Блюдо дня">
          <div className="mb-2 text-sm text-brand">
            {MEAL_LABELS[featured.mealType]} · день 1
          </div>
          <div className="overflow-hidden rounded-2xl bg-primary-soft sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] sm:items-center">
            <Link href={`/recipes/${fr.id}`} aria-label={fr.name} className="block">
              <RecipeImage recipe={fr} className="breathe mx-auto aspect-[4/3] w-full max-w-sm" />
            </Link>
            <div className="px-5 pb-5 text-center sm:py-6 sm:text-left">
              <Link href={`/recipes/${fr.id}`} className="font-display text-[26px] leading-8 sm:text-3xl sm:leading-9">
                {fv?.name ?? fr.name}
              </Link>
              <p className="mt-2 text-sm text-muted-foreground tabular">
                {fv?.timeMin} мин · {fv?.kcal} ккал · {formatMoney(cost(featured))}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2 sm:justify-start">
                <Button size="lg" asChild>
                  <Link href="/planner">
                    <ButtonArt name="planner" /> Составить новое меню
                  </Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <Link href="/menu">
                    Моё меню <ArrowRight />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
          <p className="mt-3 text-sm text-muted-foreground tabular">
            {plan.days.length} {plural(plan.days.length, "день", "дня", "дней")} · {people} {plural(people, "человек", "человека", "человек")} · бюджет {formatMoney(effectiveBudget(plan.settings))}
          </p>
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <BudgetSummary plan={plan} view={view} />
          <div className="rounded-2xl border bg-card p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-display text-lg">Первый день меню</h2>
              <Link href="/menu" className="text-sm text-brand">
                Всё меню
              </Link>
            </div>
            <ul className="divide-y">
              {day.entries.map((e) => {
                const r = index.recipes.get(e.recipeId);
                if (!r) return null;
                return (
                  <li key={e.id}>
                    <Link href={`/recipes/${r.id}`} className="flex items-center gap-4 py-3">
                      <RecipeImage recipe={r} className="size-16 shrink-0 rounded-xl" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs text-muted-foreground">{MEAL_LABELS[e.mealType]}</div>
                        <div className="font-display line-clamp-2 text-[17px] leading-6">{entryView(r, e, 0).name}</div>
                      </div>
                      <div className="text-sm tabular">{formatMoney(cost(e))}</div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
        <Link href="/shopping" className="flex flex-col rounded-2xl border bg-card p-4 transition-colors hover:bg-muted/50">
          <div className="text-sm text-muted-foreground">Список покупок</div>
          <div className="font-display mt-1 text-[32px] leading-10 tabular">{formatMoney(view.totals.grandTotal)}</div>
          <div className="text-sm text-muted-foreground tabular">
            куплено {bought} из {total}
          </div>
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-muted">
            <div className="bar-fill h-full rounded-full bg-primary" style={{ width: `${total ? (bought / total) * 100 : 0}%` }} />
          </div>
          <ul className="mt-4 space-y-2 text-sm">
            {Object.entries(view.totals.byStore).map(([sid, v]) => {
              const st = index.catalog.stores.find((x) => x.id === sid);
              return (
                <li key={sid} className="flex justify-between">
                  <span className="flex items-center gap-2">
                    <StoreDot color={st?.color ?? "#999"} /> {st?.name}
                  </span>
                  <span className="tabular">{formatMoney(v)}</span>
                </li>
              );
            })}
          </ul>
          <span className="mt-auto pt-4 text-sm text-brand">Открыть список</span>
        </Link>
      </div>
    </div>
  );
}

const ACTIONS = [
  { href: "/cook", art: "cook" as NavArtName, title: "Что приготовить сегодня?", text: "Блюда из продуктов, которые уже есть дома" },
  { href: "/cook?mode=leftovers", art: "leftovers" as NavArtName, title: "Использовать остатки", text: "Чтобы ничего не выбрасывать" },
  { href: "/to-buy", art: "buy" as NavArtName, title: "Докупить", text: "Список того, что закончилось дома" },
  { href: "/stores", art: "stores" as NavArtName, title: "Магазины и цены", text: "Сравнить корзину, добавить цены по фото чека" },
  { href: "/recipes", art: "recipes" as NavArtName, title: "Рецепты", text: "Пошаговые инструкции и КБЖУ" },
];

const STEPS = [
  { icon: Wallet, title: "Задайте условия", text: "Бюджет, состав семьи, магазины, любимые и запрещённые продукты, аллергии." },
  { icon: CalendarDays, title: "Получите меню", text: "Завтраки, обеды и ужины на каждый день — с рецептами, КБЖУ и стоимостью." },
  { icon: ListChecks, title: "Купите по списку", text: "Одинаковые продукты объединены, количество округлено до упаковок, остатки видны заранее." },
];

export default function HomePage() {
  const plan = useApp((s) => s.plan);
  const hydrated = useApp((s) => s.hydrated);
  return (
    <div className="space-y-8">
      <InstallBanner />
      <TourPrompt />
      {hydrated && plan && <GuestNotice />}
      {hydrated && !plan && <EmptyHero />}
      {hydrated && plan && <WithCatalog>{(index) => <Today index={index} />}</WithCatalog>}

      <section>
        <h2 className="font-display mb-3 text-xl">Что ещё можно</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {ACTIONS.map((a) => (
            <Link key={a.href} href={a.href} className="group rounded-2xl border bg-card p-4 transition-[transform,box-shadow,background-color] duration-200 last:col-span-2 hover:bg-muted/50 sm:hover:-translate-y-0.5 lg:last:col-span-1">
              <NavArt name={a.art} className="size-12 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110" />
              <div className="mt-3 text-sm font-medium">{a.title}</div>
              <div className="mt-1 text-xs text-muted-foreground">{a.text}</div>
            </Link>
          ))}
        </div>
      </section>

      {!plan && (
        <section>
          <h2 className="font-display mb-3 text-xl">Как это работает</h2>
          <ol className="grid gap-3 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-2xl border bg-card p-4">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <s.icon className="size-4" strokeWidth={1.5} /> Шаг {i + 1}
                </div>
                <div className="font-display mt-2 text-lg">{s.title}</div>
                <p className="mt-1 text-sm text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
