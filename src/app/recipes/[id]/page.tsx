"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";
import { WithCatalog } from "@/components/common";
import { RecipeDetails } from "@/components/recipes/recipe-details";
import { Button, ButtonArt } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { EmptyState, Label, Segmented, Select } from "@/components/ui/primitives";
import { checkRecipe, isAllergenic, reasonText } from "@/domain/filters";
import { addEntry } from "@/domain/plan-ops";
import { recipeShareText } from "@/domain/share-text";
import { formatQty } from "@/domain/units";
import { shareText } from "@/lib/share";
import type { CatalogIndex } from "@/domain/pricing";
import { familyServings } from "@/domain/scaling";
import type { MealType, Recipe } from "@/domain/types";
import { MEAL_LABELS } from "@/lib/labels";
import { useApp } from "@/store/app-store";

function AddToMenu({ recipe, index, className }: { recipe: Recipe; index: CatalogIndex; className?: string }) {
  const plan = useApp((s) => s.plan);
  const updatePlan = useApp((s) => s.updatePlan);
  const [open, setOpen] = React.useState(false);
  const [day, setDay] = React.useState(0);
  const [meal, setMeal] = React.useState<MealType>(recipe.mealTypes[0]);
  if (!plan) return null;
  const check = checkRecipe(recipe, plan.settings, index.products);
  const allergy = recipe.ingredients.some((i) => {
    const p = index.products.get(check.overrides[i.productId] ?? i.productId);
    return p && isAllergenic(p, plan.settings);
  });
  return (
    <>
      <Button size="sm" className={className} onClick={() => setOpen(true)} disabled={allergy} title={allergy ? "Содержит аллерген из ваших ограничений" : undefined}>
        <ButtonArt name="planner" /> В меню
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Добавить в меню">
          <div className="space-y-4">
            {!check.allowed && <p className="rounded-xl bg-warning-soft px-3 py-2 text-sm text-warning">Внимание: {reasonText(check.reasons[0], index.products)}</p>}
            <div>
              <Label htmlFor="add-day">День</Label>
              <Select id="add-day" className="mt-1.5" value={day} onChange={(e) => setDay(Number(e.target.value))}>
                {plan.days.map((d) => (
                  <option key={d.index} value={d.index}>
                    День {d.index + 1}
                  </option>
                ))}
              </Select>
            </div>
            <Segmented ariaLabel="Приём пищи" value={meal} onChange={setMeal} options={(Object.keys(MEAL_LABELS) as MealType[]).map((m) => ({ value: m, label: MEAL_LABELS[m] }))} />
            <Button
              className="w-full"
              onClick={() => {
                updatePlan((p) => addEntry(p, day, recipe.id, meal, familyServings(p.settings), check.overrides));
                setOpen(false);
                toast.success(`Добавлено в день ${day + 1}, список покупок обновлён`);
              }}
            >
              Добавить
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function RecipePageView({ index, id }: { index: CatalogIndex; id: string }) {
  const router = useRouter();
  const settings = useApp((s) => s.settings);
  const removeRecipe = useApp((s) => s.removeRecipe);
  const recipe = index.recipes.get(id);
  if (!recipe)
    return (
      <EmptyState
        icon={<ArrowLeft />}
        title="Рецепт не найден"
        action={
          <Button asChild variant="outline">
            <Link href="/recipes">К рецептам</Link>
          </Button>
        }
      />
    );
  const check = checkRecipe(recipe, { ...settings, maxTime: null }, index.products);
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={() => router.back()}>
          <ArrowLeft /> Назад
        </Button>
        <div className="grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto">
          <AddToMenu recipe={recipe} index={index} className="w-full sm:w-auto" />
          <Button
            variant="outline"
            size="sm"
            className="w-full sm:w-auto"
            onClick={() =>
              shareText(
                recipe.name,
                recipeShareText(
                  recipe,
                  recipe.ingredients.map((i) => {
                    const p = index.products.get(i.productId);
                    return p ? `${p.name} ${formatQty(i.amount, p.unit)}` : "";
                  }).filter(Boolean),
                ),
              )
            }
          >
            <ButtonArt name="share" /> Поделиться
          </Button>
          {recipe.custom && (
            <>
              <Button variant="outline" size="sm" asChild className="w-full sm:w-auto">
                <Link href={`/recipes/new?id=${recipe.id}`}>
                  <ButtonArt name="edit" /> Изменить
                </Link>
              </Button>
              <Button
                variant="danger"
                size="sm"
                className="w-full sm:w-auto"
                onClick={() => {
                  if (!confirm("Удалить рецепт?")) return;
                  removeRecipe(recipe.id);
                  toast("Рецепт удалён");
                  router.push("/recipes");
                }}
              >
                <ButtonArt name="trash" /> Удалить
              </Button>
            </>
          )}
        </div>
      </div>
      <h1 className="font-display mb-4 text-2xl leading-tight lg:text-3xl">{recipe.name}</h1>
      {!check.allowed && (
        <p className="mb-4 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
          Не подходит под ваши ограничения: {check.reasons.map((r) => reasonText(r, index.products)).join(", ")}
        </p>
      )}
      <RecipeDetails recipe={recipe} index={index} servings={Math.max(1, familyServings(settings))} overrides={check.overrides} storeIds={settings.storeIds} />
    </div>
  );
}

export default function RecipePage() {
  const { id } = useParams<{ id: string }>();
  return <WithCatalog>{(index) => <RecipePageView index={index} id={decodeURIComponent(id)} />}</WithCatalog>;
}
