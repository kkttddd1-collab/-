"use client";

import { AlertTriangle, Plus, Search } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { toast } from "sonner";
import { RecipeImage } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Segmented } from "@/components/ui/primitives";
import { checkRecipe, isAllergenic, reasonText } from "@/domain/filters";
import { addEntry } from "@/domain/plan-ops";
import type { CatalogIndex } from "@/domain/pricing";
import { familyServings } from "@/domain/scaling";
import type { MealType, MenuPlan } from "@/domain/types";
import { MEAL_LABELS } from "@/lib/labels";
import { useApp } from "@/store/app-store";
import { matchesQuery } from "@/lib/search-text";
import { recipeTimeLabel } from "@/lib/recipe-time";

/** Добавление блюда в день: из каталога или своего рецепта. Блюда с аллергенами добавить нельзя. */
export function AddDishDialog({ plan, dayIndex, index, open, onOpenChange }: { plan: MenuPlan; dayIndex: number; index: CatalogIndex; open: boolean; onOpenChange: (o: boolean) => void }) {
  const updatePlan = useApp((s) => s.updatePlan);
  const favorites = useApp((s) => s.favorites);
  const [meal, setMeal] = React.useState<MealType>("lunch");
  const [q, setQ] = React.useState("");
  const [onlyFav, setOnlyFav] = React.useState(false);

  const list = React.useMemo(() => {
    return [...index.recipes.values()]
      .filter((r) => matchesQuery([r.name, ...r.ingredients.map((i) => index.products.get(i.productId)?.name ?? "")], q) && (!onlyFav || favorites.includes(r.id)))
      .map((r) => {
        const check = checkRecipe(r, plan.settings, index.products);
        const allergy = r.ingredients.some((i) => {
          const p = index.products.get(check.overrides[i.productId] ?? i.productId);
          return p && isAllergenic(p, plan.settings);
        });
        return { r, check, allergy, fitsMeal: r.mealTypes.includes(meal) };
      })
      .sort((a, b) => Number(b.r.custom ?? 0) - Number(a.r.custom ?? 0) || Number(b.fitsMeal) - Number(a.fitsMeal) || Number(b.check.allowed) - Number(a.check.allowed) || a.r.name.localeCompare(b.r.name, "ru"))
      .slice(0, 60);
  }, [q, onlyFav, favorites, index, plan.settings, meal]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={`Добавить блюдо — день ${dayIndex + 1}`} wide>
        <div className="space-y-3">
          <Segmented ariaLabel="Приём пищи" value={meal} onChange={setMeal} options={(Object.keys(MEAL_LABELS) as MealType[]).map((m) => ({ value: m, label: MEAL_LABELS[m] }))} />
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск блюда" className="pl-9" aria-label="Поиск блюда" />
            </div>
            <Button variant={onlyFav ? "soft" : "outline"} onClick={() => setOnlyFav((v) => !v)} aria-pressed={onlyFav}>
              ♥ Избранное
            </Button>
          </div>
          <Link href="/recipes/new" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline">
            <Plus className="size-4" /> Создать собственное блюдо
          </Link>
          <ul className="space-y-2">
            {list.map(({ r, check, allergy }) => (
              <li key={r.id} className="flex items-center gap-3 rounded-xl border p-2">
                <RecipeImage recipe={r} size="sm" className="size-14 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">
                    {r.name} {r.custom && <span className="text-xs text-warning">· мой рецепт</span>}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {recipeTimeLabel(r)} · {r.kcal} ккал · {r.mealTypes.map((m) => MEAL_LABELS[m].toLowerCase()).join(", ")}
                  </div>
                  {!check.allowed && (
                    <div className={`mt-0.5 flex items-center gap-1 text-xs ${allergy ? "text-danger" : "text-warning"}`}>
                      <AlertTriangle className="size-3" /> {reasonText(check.reasons[0], index.products)}
                    </div>
                  )}
                </div>
                <Button
                  size="sm"
                  variant={check.allowed ? "default" : "outline"}
                  disabled={allergy}
                  title={allergy ? "Содержит аллерген — добавить нельзя" : undefined}
                  onClick={() => {
                    updatePlan((p) => addEntry(p, dayIndex, r.id, meal, familyServings(p.settings), check.overrides));
                    toast.success(`«${r.name}» добавлено. Список покупок пересчитан.`);
                    onOpenChange(false);
                  }}
                >
                  <Plus /> Добавить
                </Button>
              </li>
            ))}
            {list.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">Ничего не найдено</li>}
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}
