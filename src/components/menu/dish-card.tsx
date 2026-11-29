"use client";

import { ArrowRightLeft, CalendarArrowUp, Clock, Flame, Heart, MoreHorizontal, RefreshCw, Trash2, Users } from "lucide-react";
import * as Popover from "@radix-ui/react-popover";
import * as React from "react";
import { toast } from "sonner";
import { RecipeImage } from "@/components/common";
import { RecipeDetails } from "@/components/recipes/recipe-details";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Badge, Label, Select } from "@/components/ui/primitives";
import { rankCandidates, replaceEntry, stateFromPlan } from "@/domain/generator";
import { moveEntry, removeEntry, setServings } from "@/domain/plan-ops";
import { dishCost, type CatalogIndex } from "@/domain/pricing";
import type { MealType, MenuPlan, PlanEntry } from "@/domain/types";
import { formatMoney } from "@/domain/units";
import { MEAL_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app-store";

export function dayTitle(i: number) {
  const d = new Date();
  d.setDate(d.getDate() + i);
  return {
    short: d.toLocaleDateString("ru-RU", { weekday: "short", day: "numeric" }),
    long: d.toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" }),
  };
}

export function DishCard({ entry, plan, index, dayIndex }: { entry: PlanEntry; plan: MenuPlan; index: CatalogIndex; dayIndex: number }) {
  const recipe = index.recipes.get(entry.recipeId);
  const updatePlan = useApp((s) => s.updatePlan);
  const favorites = useApp((s) => s.favorites);
  const toggleFavorite = useApp((s) => s.toggleFavorite);
  const [dialog, setDialog] = React.useState<"recipe" | "replace" | "move" | null>(null);
  const overrides = { ...plan.productOverrides, ...entry.overrides };

  if (!recipe)
    return (
      <div className="flex items-center justify-between rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">
        Рецепт удалён из каталога
        <Button size="sm" variant="ghost" onClick={() => updatePlan((p) => removeEntry(p, entry.id))}>
          <Trash2 /> Убрать
        </Button>
      </div>
    );

  const cost = dishCost(index, recipe, entry.servings, plan.settings.storeIds, overrides);
  const fav = favorites.includes(recipe.id);

  const quickReplace = () => {
    const next = replaceEntry(plan, entry.id, index, { favorites, seed: Date.now() });
    if (!next) return toast.error("Нет других подходящих блюд для этого приёма пищи");
    updatePlan(() => next);
    const r = index.recipes.get(findRecipeId(next, entry.id) ?? "");
    toast.success(`Заменено на «${r?.name}». Список покупок пересчитан.`);
  };

  return (
    <article className="group flex gap-3 rounded-2xl border bg-card p-3 sm:flex-col sm:p-0 sm:overflow-hidden">
      <button type="button" onClick={() => setDialog("recipe")} className="shrink-0 cursor-pointer" aria-label={`Открыть рецепт: ${recipe.name}`}>
        <RecipeImage recipe={recipe} size="md" className="size-24 rounded-xl sm:aspect-[4/3] sm:size-auto sm:w-full sm:rounded-none" />
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:p-4 sm:pt-1">
        <div className="flex items-center justify-between gap-2">
          <Badge tone="primary">{MEAL_LABELS[entry.mealType]}</Badge>
          <div className="flex items-center">
            <button
              type="button"
              aria-label={fav ? "Убрать из избранного" : "Добавить в избранное"}
              aria-pressed={fav}
              onClick={() => toggleFavorite(recipe.id)}
              className="grid size-8 place-items-center rounded-lg hover:bg-muted cursor-pointer"
            >
              <Heart className={cn("size-4", fav ? "fill-danger text-danger" : "text-muted-foreground")} />
            </button>
            <DishMenu
              onReplace={() => setDialog("replace")}
              onQuickReplace={quickReplace}
              onMove={() => setDialog("move")}
              onDelete={() => {
                updatePlan((p) => removeEntry(p, entry.id));
                toast("Блюдо удалено, список покупок пересчитан");
              }}
            />
          </div>
        </div>
        <button type="button" onClick={() => setDialog("recipe")} className="text-left font-semibold leading-snug hover:text-primary cursor-pointer">
          {recipe.name}
        </button>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Clock className="size-3.5" /> {recipe.timeMin} мин
          </span>
          <span className="flex items-center gap-1">
            <Flame className="size-3.5" /> {recipe.kcal} ккал
          </span>
          <span className="flex items-center gap-1">
            <Users className="size-3.5" /> {entry.servings.toLocaleString("ru-RU")} порц.
          </span>
        </div>
        <div className="text-xs text-muted-foreground">
          Б {recipe.protein} · Ж {recipe.fat} · У {recipe.carbs} г
        </div>
        <div className="mt-auto flex items-center justify-between pt-1">
          <span className="text-sm font-semibold tabular">≈ {formatMoney(cost)}</span>
          <Button size="sm" variant="ghost" onClick={quickReplace} className="text-primary">
            <RefreshCw /> Заменить
          </Button>
        </div>
      </div>

      <Dialog open={dialog === "recipe"} onOpenChange={(o) => setDialog(o ? "recipe" : null)}>
        <DialogContent title={recipe.name} wide>
          <RecipeDetails
            recipe={recipe}
            index={index}
            servings={entry.servings}
            overrides={overrides}
            storeIds={plan.settings.storeIds}
            onServingsChange={(v) => updatePlan((p) => setServings(p, entry.id, v))}
          />
        </DialogContent>
      </Dialog>
      <ReplaceDialog open={dialog === "replace"} onOpenChange={(o) => setDialog(o ? "replace" : null)} entry={entry} plan={plan} index={index} dayIndex={dayIndex} />
      <MoveDialog open={dialog === "move"} onOpenChange={(o) => setDialog(o ? "move" : null)} entry={entry} plan={plan} dayIndex={dayIndex} />
    </article>
  );
}

function findRecipeId(plan: MenuPlan, entryId: string) {
  for (const d of plan.days) for (const e of d.entries) if (e.id === entryId) return e.recipeId;
  return null;
}

function DishMenu({ onReplace, onQuickReplace, onMove, onDelete }: { onReplace: () => void; onQuickReplace: () => void; onMove: () => void; onDelete: () => void }) {
  const [open, setOpen] = React.useState(false);
  const item = (icon: React.ReactNode, label: string, fn: () => void, danger?: boolean) => (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        setOpen(false);
        fn();
      }}
      className={cn("flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-muted cursor-pointer [&_svg]:size-4", danger && "text-danger")}
    >
      {icon}
      {label}
    </button>
  );
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button type="button" aria-label="Действия с блюдом" className="grid size-8 place-items-center rounded-lg hover:bg-muted cursor-pointer">
          <MoreHorizontal className="size-4" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={4} className="z-50 w-56 rounded-xl border bg-card p-1 shadow-lg" role="menu">
          {item(<RefreshCw />, "Заменить автоматически", onQuickReplace)}
          {item(<ArrowRightLeft />, "Выбрать замену…", onReplace)}
          {item(<CalendarArrowUp />, "Перенести в другой день…", onMove)}
          {item(<Trash2 />, "Удалить из меню", onDelete, true)}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function ReplaceDialog({
  open,
  onOpenChange,
  entry,
  plan,
  index,
  dayIndex,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  entry: PlanEntry;
  plan: MenuPlan;
  index: CatalogIndex;
  dayIndex: number;
}) {
  const updatePlan = useApp((s) => s.updatePlan);
  const favorites = useApp((s) => s.favorites);
  const candidates = React.useMemo(() => {
    if (!open) return [];
    const st = stateFromPlan(plan, index, dayIndex, entry.id);
    return rankCandidates(entry.mealType, plan.settings, index, st, { favorites, seed: 1 }, [entry.recipeId]).slice(0, 12);
  }, [open, plan, index, dayIndex, entry, favorites]);
  const current = index.recipes.get(entry.recipeId);
  const currentCost = current ? dishCost(index, current, entry.servings, plan.settings.storeIds, { ...plan.productOverrides, ...entry.overrides }) : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Выберите замену" description={`${MEAL_LABELS[entry.mealType]}: подходящие под ваши ограничения блюда`}>
        {candidates.length === 0 ? (
          <p className="text-sm text-muted-foreground">Других подходящих блюд нет — ослабьте ограничения в настройках меню.</p>
        ) : (
          <ul className="space-y-2">
            {candidates.map((c) => {
              const cost = c.costPerServing * entry.servings;
              const delta = cost - currentCost;
              return (
                <li key={c.recipe.id}>
                  <button
                    type="button"
                    onClick={() => {
                      const next = replaceEntry(plan, entry.id, index, { favorites }, c.recipe.id);
                      if (next) updatePlan(() => next);
                      onOpenChange(false);
                      toast.success(`Заменено на «${c.recipe.name}». Корзина пересчитана.`);
                    }}
                    className="flex w-full items-center gap-3 rounded-xl border p-2 text-left hover:bg-muted cursor-pointer"
                  >
                    <RecipeImage recipe={c.recipe} size="sm" className="size-14 shrink-0 rounded-lg" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{c.recipe.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {c.recipe.timeMin} мин · {c.recipe.kcal} ккал {favorites.includes(c.recipe.id) && "· ♥"}
                      </span>
                    </span>
                    <span className="text-right text-sm">
                      <span className="block font-semibold tabular">{formatMoney(cost)}</span>
                      <span className={cn("text-xs tabular", delta > 0 ? "text-danger" : "text-primary")}>
                        {delta > 0 ? "+" : delta < 0 ? "−" : ""}
                        {formatMoney(Math.abs(delta))}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}

function MoveDialog({
  open,
  onOpenChange,
  entry,
  plan,
  dayIndex,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  entry: PlanEntry;
  plan: MenuPlan;
  dayIndex: number;
}) {
  const updatePlan = useApp((s) => s.updatePlan);
  const [day, setDay] = React.useState(dayIndex);
  const [meal, setMeal] = React.useState<MealType>(entry.mealType);
  React.useEffect(() => {
    if (open) {
      setDay(dayIndex === plan.days.length - 1 ? 0 : dayIndex + 1);
      setMeal(entry.mealType);
    }
  }, [open, dayIndex, entry.mealType, plan.days.length]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Перенести блюдо">
        <div className="space-y-4">
          <div>
            <Label htmlFor="move-day">День</Label>
            <Select id="move-day" className="mt-1.5" value={day} onChange={(e) => setDay(Number(e.target.value))}>
              {plan.days.map((d) => (
                <option key={d.index} value={d.index}>
                  День {d.index + 1} — {dayTitle(d.index).long}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="move-meal">Приём пищи</Label>
            <Select id="move-meal" className="mt-1.5" value={meal} onChange={(e) => setMeal(e.target.value as MealType)}>
              {(Object.keys(MEAL_LABELS) as MealType[]).map((m) => (
                <option key={m} value={m}>
                  {MEAL_LABELS[m]}
                </option>
              ))}
            </Select>
          </div>
          <Button
            className="w-full"
            onClick={() => {
              updatePlan((p) => moveEntry(p, entry.id, day, meal));
              onOpenChange(false);
              toast.success(`Перенесено на день ${day + 1}`);
            }}
          >
            Перенести
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
