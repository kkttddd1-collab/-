"use client";

import { Heart, Users } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { RecipeImage } from "@/components/common";
import { MetaArt } from "@/components/meta-art";
import { PantryCheck } from "./pantry-check";

import { Button, ButtonArt } from "@/components/ui/button";
import { Badge, Stepper } from "@/components/ui/primitives";
import { dishCost, type CatalogIndex } from "@/domain/pricing";
import type { Recipe } from "@/domain/types";
import { formatMoney, formatQty } from "@/domain/units";
import { METHOD_LABELS, MEAL_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { recipeTimeLabel, waitLabel } from "@/lib/recipe-time";
import { useApp } from "@/store/app-store";

/** Полная карточка рецепта: фото, КБЖУ, ингредиенты на выбранное число порций, шаги, стоимость. */
export function RecipeDetails({
  recipe,
  index,
  servings: initialServings,
  overrides = {},
  storeIds,
  onServingsChange,
}: {
  recipe: Recipe;
  index: CatalogIndex;
  servings: number;
  overrides?: Record<string, string>;
  storeIds: string[];
  onServingsChange?: (v: number) => void;
}) {
  const [local, setLocal] = React.useState(initialServings);
  const servings = onServingsChange ? initialServings : local;
  const setServings = onServingsChange ?? setLocal;
  const favorites = useApp((s) => s.favorites);
  const toggleFavorite = useApp((s) => s.toggleFavorite);
  const fav = favorites.includes(recipe.id);
  const cost = dishCost(index, recipe, servings, storeIds, overrides);

  return (
    <div className="space-y-5">
      <div className="card-menu relative overflow-hidden rounded-2xl">
        <span aria-hidden className="awning" />
        <div className="dish-stage">
          <RecipeImage recipe={recipe} size="lg" className="aspect-[16/9] w-full" />
        </div>
        <button
          type="button"
          onClick={() => toggleFavorite(recipe.id)}
          aria-pressed={fav}
          aria-label={fav ? "Убрать из избранного" : "В избранное"}
          className="frame absolute right-3 top-5 z-10 grid size-10 place-items-center rounded-lg bg-card cursor-pointer"
        >
          <Heart className={cn("size-5", fav ? "fill-danger text-danger" : "text-muted-foreground")} />
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {recipe.mealTypes.map((m) => (
          <Badge key={m} tone="primary" className="frame px-2.5 py-1 text-[13px]">
            {MEAL_LABELS[m]}
          </Badge>
        ))}
        {recipe.methods.map((m) => (
          <Badge key={m} className="frame px-2.5 py-1 text-[13px]">
            {METHOD_LABELS[m]}
          </Badge>
        ))}
        {recipe.gentle && (
          <Badge tone="success" className="frame px-2.5 py-1 text-[13px]">
            Деликатное
          </Badge>
        )}
        {recipe.custom && (
          <Badge tone="accent" className="frame px-2.5 py-1 text-[13px]">
            Мой рецепт
          </Badge>
        )}
      </div>

      <div className="frame grid grid-cols-4 gap-2 rounded-2xl bg-[var(--icon-soft)] p-3 text-center">
        {[
          ["Ккал", recipe.kcal],
          ["Белки", `${recipe.protein} г`],
          ["Жиры", `${recipe.fat} г`],
          ["Углев.", `${recipe.carbs} г`],
        ].map(([k, v]) => (
          <div key={k}>
            <div className="font-display text-xl text-brand tabular">{v}</div>
            <div className="text-xs text-muted-foreground">{k}</div>
          </div>
        ))}
        <div className="col-span-4 text-[11px] text-muted-foreground">на 1 порцию, ориентировочно</div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <MetaArt name="clock" className="size-5" /> {recipeTimeLabel(recipe)}
          </span>
          <span className="flex items-center gap-1.5">
            <MetaArt name="flame" className="size-5" /> {Math.round(recipe.kcal * servings)} ккал всего
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Users className="size-4 text-muted-foreground" />
          <Stepper label="Порций" value={servings} min={0.5} max={20} step={0.5} onChange={setServings} format={(v) => v.toLocaleString("ru-RU")} />
        </div>
      </div>

      {recipe.waitMin ? (
        <p className="rounded-lg bg-[var(--icon-soft)] px-3 py-2 text-sm">
          Начните заранее: {recipe.waitMin >= 360 ? "блюдо готовится с вечера, нужна ночь в холодильнике" : `плюс ${waitLabel(recipe.waitMin)} ожидания (замачивание, настаивание или охлаждение)`}.
        </p>
      ) : null}

      <div>
        <h3 className="menu-h font-display text-lg">Ингредиенты</h3>
        <p className="mb-3 mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
          <MetaArt name="coin" className="size-5" />
          <span>
            ≈ <b className="text-foreground tabular">{formatMoney(cost)}</b> · {formatMoney(cost / Math.max(servings, 0.5))}/порция
          </span>
        </p>
        <ul className="frame rounded-xl bg-[var(--icon-soft)] py-1.5">
          {recipe.ingredients.map((ing) => {
            const pid = overrides[ing.productId] ?? ing.productId;
            const p = index.products.get(pid);
            const replaced = pid !== ing.productId;
            return (
              <li key={ing.productId} className="flex items-baseline gap-2 px-3.5 py-1.5 text-sm">
                <span>
                  {p?.name ?? pid}
                  {replaced && <span className="block text-xs text-muted-foreground">вместо «{index.products.get(ing.productId)?.name}»</span>}
                </span>
                <i aria-hidden className="leader" />
                <span className="shrink-0 font-medium tabular">{p ? formatQty(ing.amount * servings, p.unit) : ing.amount}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-1 text-xs text-muted-foreground">Соль, перец и вода — по вкусу. Стоимость — по использованному количеству, без учёта фасовки.</p>
      </div>

      <Button asChild size="lg" className="w-full">
        <Link href={`/recipes/${recipe.id}/cook?s=${servings}`}>
          <ButtonArt name="cook" /> Режим готовки
        </Link>
      </Button>

      <PantryCheck recipe={recipe} index={index} servings={servings} overrides={overrides} />

      {recipe.steps.length > 0 && (
        <div>
          <h3 className="menu-h mb-3 font-display text-lg">Пошаговый рецепт</h3>
          <ol className="space-y-3.5">
            {recipe.steps.map((step, i) => (
              <li key={i} className="flex gap-3 text-sm">
                <span className="font-display w-6 shrink-0 text-center text-[28px] leading-none text-brand">{i + 1}</span>
                <span className="pt-1 leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
