"use client";

import { ChefHat, Clock, Recycle, Refrigerator } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import * as React from "react";
import { RecipeImage, WithCatalog } from "@/components/common";
import { PageHeader } from "@/components/layout/app-shell";
import { PantryEditor } from "@/components/pantry-editor";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card-section";
import { Badge, EmptyState, Segmented, Stepper } from "@/components/ui/primitives";
import { computeBasketView } from "@/lib/basket-view";
import type { CatalogIndex } from "@/domain/pricing";
import { familyServings } from "@/domain/scaling";
import { suggestFromStock } from "@/domain/suggestions";
import { formatQty } from "@/domain/units";
import { useApp } from "@/store/app-store";
import { recipeTimeLabel } from "@/lib/recipe-time";

function CookView({ index }: { index: CatalogIndex }) {
  const params = useSearchParams();
  const [mode, setMode] = React.useState<"today" | "leftovers">(params.get("mode") === "leftovers" ? "leftovers" : "today");
  const settings = useApp((s) => s.settings);
  const pantry = useApp((s) => s.pantry);
  const plan = useApp((s) => s.plan);
  const shopping = useApp((s) => s.shopping);
  const [servings, setServings] = React.useState(Math.max(1, familyServings(settings)));

  const { stock, leftoverIds } = React.useMemo(() => {
    const m = new Map<string, number>();
    for (const p of pantry) m.set(p.productId, (m.get(p.productId) ?? 0) + p.amount);
    const left = new Set<string>();
    if (mode === "leftovers" && plan) {
      for (const i of computeBasketView(index, plan, pantry, shopping).items) {
        if (i.leftover > 0) {
          left.add(i.productId);
          m.set(i.productId, (m.get(i.productId) ?? 0) + i.leftover);
        }
      }
    }
    return { stock: m, leftoverIds: left };
  }, [mode, pantry, plan, shopping, index]);

  const suggestions = React.useMemo(() => {
    const list = suggestFromStock(stock, { ...settings, maxTime: null }, index, servings, 0);
    if (mode !== "leftovers") return list.slice(0, 18);
    // В режиме остатков — сначала блюда, которые используют именно остатки.
    return list
      .map((s) => ({ s, left: s.recipe.ingredients.filter((i) => leftoverIds.has(s.overrides[i.productId] ?? i.productId)).length }))
      .filter((x) => x.left > 0)
      .sort((a, b) => b.left - a.left || b.s.coverage - a.s.coverage)
      .map((x) => x.s)
      .slice(0, 18);
  }, [stock, settings, index, servings, mode, leftoverIds]);

  return (
    <>
      <PageHeader title={mode === "today" ? "Что приготовить сегодня?" : "Использовать остатки"} description="Блюда из того, что уже есть, — с учётом ваших аллергий и ограничений." />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented
          ariaLabel="Режим"
          className="max-w-md flex-1"
          value={mode}
          onChange={setMode}
          options={[
            { value: "today", label: "Из запасов дома" },
            { value: "leftovers", label: "Из остатков после закупки" },
          ]}
        />
        <div className="flex items-center gap-2 text-sm">
          Порций <Stepper label="Порций" value={servings} min={1} max={12} onChange={setServings} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_360px] lg:items-start">
        <div>
          {stock.size === 0 ? (
            <EmptyState
              icon={mode === "today" ? <Refrigerator /> : <Recycle />}
              title={mode === "today" ? "Добавьте продукты, которые есть дома" : "Остатков пока нет"}
              text={mode === "today" ? "Укажите в списке справа, что лежит в холодильнике и шкафу." : "Остатки появляются, когда фасовка больше, чем нужно для меню. Составьте меню, чтобы их увидеть."}
              action={
                mode === "leftovers" && !plan ? (
                  <Button asChild>
                    <Link href="/planner">Составить меню</Link>
                  </Button>
                ) : undefined
              }
            />
          ) : suggestions.length === 0 ? (
            <EmptyState icon={<ChefHat />} title="Подходящих блюд не нашлось" text="Ни одно блюдо из каталога не использует эти продукты с учётом ваших аллергий и ограничений. Добавьте другие продукты." />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {suggestions.map((s) => (
                <li key={s.recipe.id} className="flex gap-3 rounded-2xl border bg-card p-3">
                  <RecipeImage recipe={s.recipe} size="sm" className="size-20 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/recipes/${s.recipe.id}`} className="font-medium leading-snug hover:text-brand">
                      {s.recipe.name}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <Badge tone={s.coverage === 1 ? "primary" : "accent"}>{s.coverage === 1 ? "всё есть" : `есть ${Math.round(s.coverage * 100)}%`}</Badge>
                      <span className="flex items-center gap-1">
                        <Clock className="size-3" /> {recipeTimeLabel(s.recipe)}
                      </span>
                    </div>
                    {s.missing.length > 0 && (
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        Докупить:{" "}
                        {s.missing
                          .map((m) => {
                            const p = index.products.get(m.productId);
                            return p ? `${p.name.toLowerCase()} ${formatQty(m.amount, p.unit)}` : m.productId;
                          })
                          .join(", ")}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Card icon={<Refrigerator />} title="Холодильник">
          <PantryEditor index={index} compact />
        </Card>
      </div>
    </>
  );
}

export default function CookPage() {
  return (
    <React.Suspense>
      <WithCatalog>{(index) => <CookView index={index} />}</WithCatalog>
    </React.Suspense>
  );
}
