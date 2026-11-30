"use client";

import { ArrowRight, BookOpen, ChefHat, ListChecks, Recycle, Refrigerator, Sparkles, Store, Wallet } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { RecipeImage, StoreDot, WithCatalog } from "@/components/common";
import { BudgetSummary } from "@/components/menu/budget-summary";
import { OnboardingWizard } from "@/components/onboarding/wizard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import type { CatalogIndex } from "@/domain/pricing";
import { effectiveBudget } from "@/domain/scaling";
import { formatMoney } from "@/domain/units";
import { computeBasketView } from "@/lib/basket-view";
import { MEAL_LABELS } from "@/lib/labels";
import { plural } from "@/lib/utils";
import { useApp } from "@/store/app-store";

function Hero({ hasPlan }: { hasPlan: boolean }) {
  const settings = useApp((s) => s.settings);
  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-emerald-700 px-5 py-7 text-white sm:px-8 sm:py-10 dark:to-emerald-900">
      <div className="relative z-10 max-w-xl">
        <Badge className="bg-white/15 text-white">меню + список покупок</Badge>
        <h1 className="mt-3 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">Меню на неделю под ваш бюджет</h1>
        <p className="mt-3 text-white/85 sm:text-lg">
          Укажите бюджет, магазин и что вы любите — получите готовое меню с рецептами и точный список покупок с учётом фасовки.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button size="lg" asChild className="bg-white text-emerald-800 hover:bg-white/90 hover:brightness-100">
            <Link href="/planner">
              <Sparkles /> {hasPlan ? "Составить новое меню" : "Составить меню"}
            </Link>
          </Button>
          <Button size="lg" variant="ghost" asChild className="bg-white/15 text-white hover:bg-white/25">
            <Link href="/pantry">
              <Refrigerator /> Что дома
            </Link>
          </Button>
          {hasPlan && (
            <Button size="lg" variant="ghost" asChild className="text-white hover:bg-white/10">
              <Link href="/menu">
                Моё меню <ArrowRight />
              </Link>
            </Button>
          )}
        </div>
        <p className="mt-4 text-sm text-white/70">
          Сейчас: бюджет {formatMoney(effectiveBudget(settings))} на {settings.days} {plural(settings.days, "день", "дня", "дней")}, {settings.adults + settings.children}{" "}
          {plural(settings.adults + settings.children, "человек", "человека", "человек")}
        </p>
      </div>
      <div className="pointer-events-none absolute -right-6 -bottom-8 hidden select-none text-[9rem] leading-none opacity-90 sm:block" aria-hidden>
        🥗
      </div>
      <div className="pointer-events-none absolute right-36 top-4 hidden select-none text-6xl opacity-80 lg:block" aria-hidden>
        🛒
      </div>
    </section>
  );
}

function PantryTile() {
  const pantry = useApp((s) => s.pantry);
  const hydrated = useApp((s) => s.hydrated);
  const n = hydrated ? pantry.filter((p) => p.amount > 0).length : 0;
  const soon = hydrated ? pantry.filter((p) => p.expiresAt && (new Date(p.expiresAt).getTime() - Date.now()) / 864e5 < 3).length : 0;
  return (
    <Link href="/pantry" className="flex items-center gap-4 rounded-2xl border bg-card p-4 transition-colors hover:border-primary">
      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
        <Refrigerator className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="font-semibold">Что есть дома</div>
        <div className="text-sm text-muted-foreground">
          {n ? `${n} ${plural(n, "продукт", "продукта", "продуктов")}` : "Пока ничего не добавлено"}
          {soon > 0 && <span className="text-danger"> · скоро истекает срок: {soon}</span>}
        </div>
      </div>
      <ArrowRight className="size-5 text-muted-foreground" />
    </Link>
  );
}

function Today({ index }: { index: CatalogIndex }) {
  const plan = useApp((s) => s.plan)!;
  const shopping = useApp((s) => s.shopping);
  const pantry = useApp((s) => s.pantry);
  const view = React.useMemo(() => computeBasketView(index, plan, pantry, shopping), [index, plan, pantry, shopping]);
  const day = plan.days[0];
  const total = view.items.filter((i) => i.toBuy > 0).length + view.manual.length;
  const bought = view.items.filter((i) => i.toBuy > 0 && shopping.checked[i.productId]).length + view.manual.filter((m) => shopping.checked[m.id]).length;
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        <BudgetSummary plan={plan} view={view} />
        <div className="rounded-2xl border bg-card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Первый день меню</h2>
            <Link href="/menu" className="text-sm font-medium text-primary">
              Всё меню
            </Link>
          </div>
          <ul className="grid gap-2 sm:grid-cols-3">
            {day.entries.map((e) => {
              const r = index.recipes.get(e.recipeId);
              if (!r) return null;
              return (
                <li key={e.id}>
                  <Link href={`/recipes/${r.id}`} className="flex items-center gap-3 rounded-xl border p-2 hover:bg-muted sm:flex-col sm:items-stretch sm:p-0 sm:overflow-hidden">
                    <RecipeImage recipe={r} size="sm" className="size-14 shrink-0 rounded-lg sm:aspect-[16/10] sm:size-auto sm:w-full sm:rounded-none" />
                    <div className="min-w-0 sm:p-3 sm:pt-0">
                      <div className="text-xs text-muted-foreground">{MEAL_LABELS[e.mealType]}</div>
                      <div className="line-clamp-2 text-sm font-medium">{r.name}</div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <Link href="/shopping" className="flex flex-col rounded-2xl border bg-card p-4 hover:border-primary">
        <div className="flex items-center gap-2 font-semibold">
          <ListChecks className="size-5 text-primary" /> Список покупок
        </div>
        <div className="mt-3 text-3xl font-bold tabular">{formatMoney(view.totals.grandTotal)}</div>
        <div className="text-sm text-muted-foreground">
          куплено {bought} из {total}
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary" style={{ width: `${total ? (bought / total) * 100 : 0}%` }} />
        </div>
        <ul className="mt-4 space-y-1.5 text-sm">
          {Object.entries(view.totals.byStore).map(([sid, v]) => {
            const st = index.catalog.stores.find((s) => s.id === sid);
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
        <span className="mt-auto pt-4 text-sm font-medium text-primary">Открыть список →</span>
      </Link>
    </div>
  );
}

const ACTIONS = [
  { href: "/cook", icon: ChefHat, title: "Что приготовить сегодня?", text: "Блюда из продуктов, которые уже есть дома" },
  { href: "/cook?mode=leftovers", icon: Recycle, title: "Использовать остатки", text: "Чтобы ничего не выбрасывать" },
  { href: "/stores", icon: Store, title: "Сравнить магазины", text: "Пятёрочка, Магнит, Чижик и ваши" },
  { href: "/recipes", icon: BookOpen, title: "Рецепты", text: "Пошаговые инструкции и КБЖУ" },
];

const STEPS = [
  { icon: Wallet, title: "Задайте условия", text: "Бюджет, состав семьи, магазины, любимые и запрещённые продукты, аллергии." },
  { icon: Sparkles, title: "Получите меню", text: "Завтраки, обеды и ужины на каждый день — с рецептами, КБЖУ и стоимостью." },
  { icon: ListChecks, title: "Купите по списку", text: "Одинаковые продукты объединены, количество округлено до упаковок, остатки видны заранее." },
];

export default function HomePage() {
  const plan = useApp((s) => s.plan);
  const hydrated = useApp((s) => s.hydrated);
  const onboardingDone = useApp((s) => s.onboardingDone);
  const setOnboardingDone = useApp((s) => s.setOnboardingDone);
  // Новичок: меню ещё нет и мастер не пройден — показываем мастер вместо длинной формы.
  const showWizard = hydrated && !plan && !onboardingDone;
  return (
    <div className="space-y-6">
      {showWizard && <OnboardingWizard onDone={() => setOnboardingDone(true)} />}
      <Hero hasPlan={hydrated && !!plan} />
      <PantryTile />
      {hydrated && plan && <WithCatalog>{(index) => <Today index={index} />}</WithCatalog>}

      <section>
        <h2 className="mb-3 text-lg font-semibold">Быстрые действия</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {ACTIONS.map((a) => (
            <Link key={a.href} href={a.href} className="group rounded-2xl border bg-card p-4 transition-colors hover:border-primary">
              <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary">
                <a.icon className="size-5" />
              </span>
              <div className="mt-3 text-sm font-semibold group-hover:text-primary">{a.title}</div>
              <div className="mt-0.5 text-xs text-muted-foreground">{a.text}</div>
            </Link>
          ))}
        </div>
      </section>

      {!plan && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">Как это работает</h2>
          <ol className="grid gap-3 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-2xl border bg-card p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                  <s.icon className="size-4" /> Шаг {i + 1}
                </div>
                <div className="mt-2 font-semibold">{s.title}</div>
                <p className="mt-1 text-sm text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
