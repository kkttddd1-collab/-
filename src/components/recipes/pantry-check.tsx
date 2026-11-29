"use client";

import { Check, ListPlus, Refrigerator, ShoppingBasket } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { allocatedFromList, checkRecipeAgainstPantry, visibleBuyItems } from "@/domain/pantry-check";
import type { CatalogIndex } from "@/domain/pricing";
import type { Recipe } from "@/domain/types";
import { formatQty } from "@/domain/units";
import { cn, plural } from "@/lib/utils";
import { useApp } from "@/store/app-store";

/** Сравнивает рецепт с тем, что есть дома, и добавляет недостающее в список «Докупить». */
export function PantryCheck({ recipe, index, servings, overrides }: { recipe: Recipe; index: CatalogIndex; servings: number; overrides: Record<string, string> }) {
  const pantry = useApp((s) => s.pantry);
  const buyList = useApp((s) => s.buyList);
  const addRecipeToBuy = useApp((s) => s.addRecipeToBuy);

  const rows = React.useMemo(
    () => checkRecipeAgainstPantry(recipe, servings, overrides, pantry, allocatedFromList(buyList, recipe.id)),
    [recipe, servings, overrides, pantry, buyList],
  );
  const missing = rows.filter((r) => r.missing > 0.001);
  const inList = buyList.some((i) => i.sources.some((s) => s.recipeId === recipe.id));
  const listCount = visibleBuyItems(buyList).length;

  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="mb-3 flex items-center gap-2 font-semibold">
        <Refrigerator className="size-5 text-primary" /> Что есть дома
      </div>
      {pantry.length === 0 && (
        <p className="mb-3 rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
          Вы ещё не указали, что лежит дома — поэтому докупать придётся всё.{" "}
          <Link href="/profile" className="font-medium text-primary">
            Добавить запасы
          </Link>
        </p>
      )}
      <ul className="divide-y rounded-xl border">
        {rows.map((r) => {
          const p = index.products.get(r.productId);
          if (!p) return null;
          const ok = r.missing <= 0.001;
          return (
            <li key={r.productId} className="flex items-center gap-3 px-3 py-2 text-sm">
              <span className={cn("grid size-5 shrink-0 place-items-center rounded-full", ok ? "bg-primary text-primary-foreground" : "bg-warning-soft text-warning")}>
                {ok ? <Check className="size-3" /> : <ShoppingBasket className="size-3" />}
              </span>
              <span className="min-w-0 flex-1">
                {p.name}
                <span className="block text-xs text-muted-foreground">
                  нужно {formatQty(r.need, p.unit)}
                  {r.have > 0 && !ok ? `, дома ${formatQty(r.have, p.unit)}` : ""}
                </span>
              </span>
              <span className={cn("shrink-0 text-xs font-medium", ok ? "text-primary" : "text-warning")}>{ok ? "есть" : `докупить ${formatQty(r.missing, p.unit)}`}</span>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {missing.length === 0 ? (
          <p className="flex items-center gap-1.5 text-sm font-medium text-primary">
            <Check className="size-4" /> Дома есть всё для этого рецепта
          </p>
        ) : (
          <Button
            onClick={() => {
              addRecipeToBuy(recipe.id, recipe.name, rows);
              toast.success(`Добавлено в «Докупить»: ${missing.length} ${plural(missing.length, "продукт", "продукта", "продуктов")}`);
            }}
          >
            <ListPlus /> {inList ? "Обновить в списке «Докупить»" : `Докупить недостающее (${missing.length})`}
          </Button>
        )}
        <Button variant="outline" asChild>
          <Link href="/to-buy">Список «Докупить»{listCount > 0 ? ` · ${listCount}` : ""}</Link>
        </Button>
      </div>
      {inList && missing.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Этот рецепт уже в списке. Если вы изменили порции, нажмите «Обновить» — количество пересчитается, дубли не появятся.</p>}
    </div>
  );
}
