"use client";

import { Clock, Flame, Heart, Users } from "lucide-react";
import * as React from "react";
import { RecipeImage } from "@/components/common";
import { PantryCheck } from "./pantry-check";

/** Название источника фото по адресу страницы снимка. */
function photoSourceName(url: string): string {
  try {
    const h = new URL(url).hostname;
    if (h.includes("wikimedia")) return "Wikimedia Commons";
    if (h.includes("pexels")) return "Pexels";
    return h.replace(/^www\./, "");
  } catch {
    return "источник";
  }
}
import { Badge, Stepper } from "@/components/ui/primitives";
import { dishCost, type CatalogIndex } from "@/domain/pricing";
import type { Recipe } from "@/domain/types";
import { formatMoney, formatQty } from "@/domain/units";
import { METHOD_LABELS, MEAL_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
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
      <div className="relative overflow-hidden rounded-2xl">
        <RecipeImage recipe={recipe} size="lg" className="aspect-[16/9] w-full" />
        <button
          type="button"
          onClick={() => toggleFavorite(recipe.id)}
          aria-pressed={fav}
          aria-label={fav ? "Убрать из избранного" : "В избранное"}
          className="absolute right-3 top-3 grid size-10 place-items-center rounded-full bg-card/90 shadow cursor-pointer"
        >
          <Heart className={cn("size-5", fav ? "fill-danger text-danger" : "text-muted-foreground")} />
        </button>
        {recipe.photoCredit && recipe.imageUrl && (
          <a
            href={recipe.photoCredit.url}
            target="_blank"
            rel="noopener noreferrer"
            className="absolute bottom-2 left-2 max-w-[80%] truncate rounded-full bg-black/55 px-2.5 py-1 text-[11px] text-white backdrop-blur hover:bg-black/70"
          >
            Фото: {recipe.photoCredit.author} / {photoSourceName(recipe.photoCredit.url)}
          </a>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {recipe.mealTypes.map((m) => (
          <Badge key={m} tone="primary">
            {MEAL_LABELS[m]}
          </Badge>
        ))}
        {recipe.methods.map((m) => (
          <Badge key={m}>{METHOD_LABELS[m]}</Badge>
        ))}
        {recipe.custom && <Badge tone="accent">Мой рецепт</Badge>}
      </div>

      <div className="grid grid-cols-4 gap-2 rounded-2xl bg-muted p-3 text-center">
        {[
          ["Ккал", recipe.kcal],
          ["Белки", `${recipe.protein} г`],
          ["Жиры", `${recipe.fat} г`],
          ["Углев.", `${recipe.carbs} г`],
        ].map(([k, v]) => (
          <div key={k}>
            <div className="text-base font-semibold tabular">{v}</div>
            <div className="text-xs text-muted-foreground">{k}</div>
          </div>
        ))}
        <div className="col-span-4 text-[11px] text-muted-foreground">на 1 порцию, ориентировочно</div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Clock className="size-4" /> {recipe.timeMin} мин
          </span>
          <span className="flex items-center gap-1.5">
            <Flame className="size-4" /> {Math.round(recipe.kcal * servings)} ккал всего
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Users className="size-4 text-muted-foreground" />
          <Stepper label="Порций" value={servings} min={0.5} max={20} step={0.5} onChange={setServings} format={(v) => v.toLocaleString("ru-RU")} />
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-baseline justify-between">
          <h3 className="font-semibold">Ингредиенты</h3>
          <span className="text-sm text-muted-foreground">
            ≈ <b className="text-foreground tabular">{formatMoney(cost)}</b> · {formatMoney(cost / Math.max(servings, 0.5))}/порция
          </span>
        </div>
        <ul className="divide-y rounded-xl border">
          {recipe.ingredients.map((ing) => {
            const pid = overrides[ing.productId] ?? ing.productId;
            const p = index.products.get(pid);
            const replaced = pid !== ing.productId;
            return (
              <li key={ing.productId} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span>
                  {p?.name ?? pid}
                  {replaced && <span className="block text-xs text-muted-foreground">вместо «{index.products.get(ing.productId)?.name}»</span>}
                </span>
                <span className="shrink-0 font-medium tabular">{p ? formatQty(ing.amount * servings, p.unit) : ing.amount}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-1 text-xs text-muted-foreground">Соль, перец и вода — по вкусу. Стоимость — по использованному количеству, без учёта фасовки.</p>
      </div>

      <PantryCheck recipe={recipe} index={index} servings={servings} overrides={overrides} />

      {recipe.steps.length > 0 && (
        <div>
          <h3 className="mb-2 font-semibold">Пошаговый рецепт</h3>
          <ol className="space-y-3">
            {recipe.steps.map((step, i) => (
              <li key={i} className="flex gap-3 text-sm">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-semibold text-primary">{i + 1}</span>
                <span className="pt-0.5 leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
